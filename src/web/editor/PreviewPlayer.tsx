import { useEffect, useRef, useState } from 'react'
import { clipVideoId, revealVideoId } from '../../shared/game.ts'
import { formatTime } from '../../shared/time.ts'
import type { HypeMoments, Song } from '../../shared/types.ts'
import { fetchHypeMoments } from '../api.ts'
import { useYouTubePlayer, youtubeErrorText } from '../youtube-player.ts'

type PreviewPlayerProps = {
  heading: string
  song: Song
  songKey: string
  onChange: (patch: Partial<Song>) => void
}

export function PreviewPlayer({ heading, song, songKey, onChange }: PreviewPlayerProps) {
  const [error, setError] = useState<number | null>(null)
  const { hostRef, player } = useYouTubePlayer(true, { onError: setError })
  const [time, setTime] = useState(0)
  const [loadedVideoId, setLoadedVideoId] = useState<string | null>(null)
  const loadedRef = useRef<string | null>(null)
  const stopAtRef = useRef<number | null>(null)
  const clipId = clipVideoId(song)
  const revealId = revealVideoId(song)
  const [hype, setHype] = useState<{ videoId: string; moments: HypeMoments } | null>(null)

  useEffect(() => {
    if (!revealId) return
    let cancelled = false
    fetchHypeMoments(revealId).then(
      (moments) => !cancelled && setHype({ videoId: revealId, moments }),
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [revealId])
  const hypeMoments = hype?.videoId === revealId ? hype.moments : null

  function load(videoId: string | null, start: number, play: boolean, stopAt: number | null) {
    if (!player || !videoId) return
    stopAtRef.current = stopAt
    if (videoId !== loadedRef.current) {
      setError(null)
      if (play) player.loadVideoById({ videoId, startSeconds: start })
      else player.cueVideoById({ videoId, startSeconds: start })
      loadedRef.current = videoId
      setLoadedVideoId(videoId)
      return
    }
    player.seekTo(start, true)
    if (play) player.playVideo()
    else player.pauseVideo()
  }

  useEffect(() => {
    load(clipId, song.clipStart, false, null)
    // Re-cue only when another song is selected or its link changes, not on every timing edit.
  }, [player, songKey, clipId])

  useEffect(() => {
    if (!player) return
    const timer = window.setInterval(() => {
      const current = player.getCurrentTime() ?? 0
      setTime(current)
      if (stopAtRef.current !== null && current >= stopAtRef.current) {
        player.pauseVideo()
        stopAtRef.current = null
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [player])

  const now = Math.round(time)
  const onClipVideo = loadedVideoId !== null && loadedVideoId === clipId
  const onRevealVideo = loadedVideoId !== null && loadedVideoId === revealId

  return (
    <div className="preview">
      <div className="preview-heading">{heading}</div>
      <div className="preview-video" ref={hostRef} />
      {!clipId && <p className="hint">Paste a YouTube link into the song.</p>}
      {error !== null && <p className="preview-error">{youtubeErrorText(error)}</p>}
      <div className="preview-now">
        now <b>{formatTime(time)}</b>
      </div>

      <div className="preview-group">
        <h3>Clip players guess from</h3>
        <button className="btn btn-primary" disabled={!clipId} onClick={() => load(clipId, song.clipStart, true, song.clipEnd)}>
          ▶ Listen {formatTime(song.clipStart)}–{song.clipEnd !== null ? formatTime(song.clipEnd) : '…'}
        </button>
        <div className="preview-buttons">
          <button
            className="btn"
            disabled={!onClipVideo}
            onClick={() => onChange({ clipStart: now, clipEnd: song.clipEnd !== null && song.clipEnd <= now ? null : song.clipEnd })}
          >
            Start = {formatTime(now)}
          </button>
          <button className="btn" disabled={!onClipVideo || now <= song.clipStart} onClick={() => onChange({ clipEnd: now })}>
            End = {formatTime(now)}
          </button>
        </div>
      </div>

      <div className="preview-group">
        <h3>Answer reveal{song.revealYoutube ? ' (separate link)' : ''}</h3>
        <button className="btn btn-primary" disabled={!revealId} onClick={() => load(revealId, song.revealStart, true, null)}>
          ▶ From {formatTime(song.revealStart)}
        </button>
        <div className="preview-buttons">
          <button className="btn" disabled={!onRevealVideo} onClick={() => onChange({ revealStart: now })}>
            Answer starts = {formatTime(now)}
          </button>
          {hypeMoments?.status === 'ok' && (
            <button
              className="btn"
              title="The peak of YouTube’s “Most replayed” graph — usually the chorus or the drop"
              onClick={() => {
                onChange({ revealStart: hypeMoments.suggestedRevealStart })
                load(revealId, hypeMoments.suggestedRevealStart, true, null)
              }}
            >
              Most replayed = {formatTime(hypeMoments.suggestedRevealStart)}
            </button>
          )}
        </div>
        {hypeMoments && hypeMoments.status !== 'ok' && (
          <p className="hint">YouTube has no “Most replayed” data for this video — pick the chorus by ear.</p>
        )}
      </div>

      <p className="hint">Scrub the player to the right moment and press a button — the timing is saved to the song.</p>
    </div>
  )
}
