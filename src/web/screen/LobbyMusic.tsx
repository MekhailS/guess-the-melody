import { useEffect, useRef } from 'react'
import type { LobbyTrack } from '../../shared/types.ts'
import { PLAYER_STATE, useYouTubePlayer } from '../youtube-player.ts'

const EXCERPT_SECONDS = 15
const CROSSFADE_SECONDS = 3
const FADE_OUT_SECONDS = 1.5
const LOAD_TIMEOUT_MS = 8000
// Background music sits under the game: a share of the host's volume.
const VOLUME_SHARE = 0.6
const FALLBACK_START_SECONDS = 30

type Deck = { player: YT.Player; volume: number; failed: boolean }
type LobbySettings = { tracks: LobbyTrack[]; excludedVideoIds: Set<string>; volume: number }

type LobbyMusicProps = LobbySettings & { active: boolean }

// Two hidden players take turns: while one plays its excerpt, the other loads the next song,
// then they crossfade on an equal-power curve so the loudness never dips in the middle.
export function LobbyMusic({ active, tracks, excludedVideoIds, volume }: LobbyMusicProps) {
  const decks = useRef<Deck[]>([])
  // Some videos pass YouTube's embed check but still refuse to play in an embed; skip them for the session.
  const unplayable = useRef(new Set<string>())
  const deckA = useYouTubePlayer(false, { onError: () => markFailed(decks.current[0]) })
  const deckB = useYouTubePlayer(false, { onError: () => markFailed(decks.current[1]) })
  const settings = useRef<LobbySettings>({ tracks, excludedVideoIds, volume })
  const session = useRef(0)
  useEffect(() => {
    settings.current = { tracks, excludedVideoIds, volume }
  })

  useEffect(() => {
    if (!active || !deckA.player || !deckB.player) return
    const sessionDecks: Deck[] = [
      { player: deckA.player, volume: 0, failed: false },
      { player: deckB.player, volume: 0, failed: false },
    ]
    decks.current = sessionDecks
    const controller = new AbortController()
    const thisSession = ++session.current
    void playLobby(sessionDecks, settings, unplayable.current, controller.signal)
    return () => {
      controller.abort()
      // If music is switched back on mid-fade, the new session owns the players.
      void fadeOutAndPause(sessionDecks, () => session.current === thisSession)
    }
  }, [active, deckA.player, deckB.player])

  return (
    <div className="lobby-music" aria-hidden>
      <div className="lobby-music-deck" ref={deckA.hostRef} />
      <div className="lobby-music-deck" ref={deckB.hostRef} />
    </div>
  )
}

function markFailed(deck: Deck | undefined) {
  if (deck) deck.failed = true
}

async function playLobby(
  decks: Deck[],
  settings: { current: LobbySettings },
  unplayable: Set<string>,
  signal: AbortSignal,
) {
  const queue = createTrackQueue(settings, unplayable)
  let incomingIndex = 0
  let outgoing: Deck | null = null

  while (!signal.aborted) {
    const track = queue.next()
    if (!track) return
    const incoming = decks[incomingIndex]!
    // Muted until it is really playing, so a slow start can't blast at full volume.
    incoming.player.mute()
    setDeckVolume(incoming, 0)
    incoming.failed = false
    incoming.player.loadVideoById({ videoId: track.videoId, startSeconds: track.start ?? FALLBACK_START_SECONDS })
    const started = await waitUntilPlaying(incoming, signal)
    if (signal.aborted) {
      incoming.player.pauseVideo()
      return
    }
    if (!started) {
      // Broken or blocked video: the current excerpt keeps playing while we try another one.
      unplayable.add(track.videoId)
      incoming.player.stopVideo()
      continue
    }

    const startedAt = performance.now()
    incoming.player.unMute()
    const fading = outgoing
    const fadingFrom = fading?.volume ?? 0
    await ramp(
      (fading ? CROSSFADE_SECONDS : 2) * 1000,
      (progress) => {
        setDeckVolume(incoming, targetVolume(settings) * Math.sin((progress * Math.PI) / 2))
        if (fading) setDeckVolume(fading, fadingFrom * Math.cos((progress * Math.PI) / 2))
      },
      signal,
    )
    if (signal.aborted) return
    fading?.player.pauseVideo()
    outgoing = incoming
    incomingIndex = 1 - incomingIndex

    // Start loading the next song a second early so the crossfade lands on time.
    const nextLoadAt = startedAt + (EXCERPT_SECONDS - CROSSFADE_SECONDS - 1) * 1000
    while (!signal.aborted && performance.now() < nextLoadAt) {
      setDeckVolume(incoming, targetVolume(settings))
      await sleep(250)
    }
  }
}

async function fadeOutAndPause(decks: Deck[], stillOwned: () => boolean) {
  const from = decks.map((deck) => deck.volume)
  const startedAt = performance.now()
  for (;;) {
    if (!stillOwned()) return
    const progress = Math.min(1, (performance.now() - startedAt) / (FADE_OUT_SECONDS * 1000))
    decks.forEach((deck, index) => setDeckVolume(deck, from[index]! * (1 - progress)))
    if (progress >= 1) break
    await sleep(50)
  }
  for (const deck of decks) deck.player.pauseVideo()
}

function createTrackQueue(settings: { current: LobbySettings }, unplayable: Set<string>) {
  let pending: LobbyTrack[] = []
  let lastVideoId: string | null = null
  return {
    next(): LobbyTrack | null {
      const { tracks, excludedVideoIds } = settings.current
      const allowed = (track: LobbyTrack) => !excludedVideoIds.has(track.videoId) && !unplayable.has(track.videoId)
      const playable = tracks.filter(allowed)
      if (playable.length === 0) return null
      pending = pending.filter(allowed)
      if (pending.length === 0) {
        pending = shuffle(playable)
        if (pending.length > 1 && pending[0]!.videoId === lastVideoId) pending.push(pending.shift()!)
      }
      const track = pending.shift()!
      lastVideoId = track.videoId
      return track
    },
  }
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

function targetVolume(settings: { current: LobbySettings }): number {
  return settings.current.volume * VOLUME_SHARE
}

function setDeckVolume(deck: Deck, volume: number) {
  deck.volume = volume
  deck.player.setVolume(Math.round(volume))
}

async function waitUntilPlaying(deck: Deck, signal: AbortSignal): Promise<boolean> {
  const deadline = performance.now() + LOAD_TIMEOUT_MS
  while (!signal.aborted && !deck.failed && performance.now() < deadline) {
    if (deck.player.getPlayerState() === PLAYER_STATE.playing) return true
    await sleep(100)
  }
  return false
}

async function ramp(durationMs: number, update: (progress: number) => void, signal?: AbortSignal) {
  const startedAt = performance.now()
  for (;;) {
    if (signal?.aborted) return
    const progress = Math.min(1, (performance.now() - startedAt) / durationMs)
    update(progress)
    if (progress >= 1) return
    await sleep(50)
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
