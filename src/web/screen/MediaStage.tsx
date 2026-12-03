import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { MediaIntent, ScreenTelemetry } from '../../shared/types.ts'
import { cx } from '../ui.ts'
import { PLAYER_STATE, useYouTubePlayer } from '../youtube-player.ts'

type MediaStageProps = {
  media: MediaIntent
  revealed: boolean
  soundUnlocked: boolean
  onTelemetry: (telemetry: ScreenTelemetry) => void
  onClipEnded: () => void
  children?: ReactNode
}

// The only place that plays audio. Stays mounted and hidden while people guess, so the
// reveal is the same player simply becoming visible.
export function MediaStage({ media, revealed, soundUnlocked, onTelemetry, onClipEnded, children }: MediaStageProps) {
  const [error, setError] = useState<number | null>(null)
  const { hostRef, player } = useYouTubePlayer(false, { onError: setError })
  const appliedRef = useRef({ videoId: null as string | null, seekSeq: -1, playing: false })
  const latestRef = useRef({ media, soundUnlocked, error, onTelemetry, onClipEnded })
  useEffect(() => {
    latestRef.current = { media, soundUnlocked, error, onTelemetry, onClipEnded }
  })

  useEffect(() => {
    if (!player) return
    const applied = appliedRef.current
    if (media.videoId !== applied.videoId) {
      setError(null)
      if (media.videoId) {
        const source = { videoId: media.videoId, startSeconds: media.seekTo }
        if (media.playing) player.loadVideoById(source)
        else player.cueVideoById(source)
      } else {
        player.stopVideo()
      }
      appliedRef.current = { videoId: media.videoId, seekSeq: media.seekSeq, playing: media.playing }
      return
    }
    if (media.seekSeq !== applied.seekSeq) {
      player.seekTo(media.seekTo, true)
      applied.seekSeq = media.seekSeq
    }
    if (media.playing !== applied.playing) {
      if (media.playing) player.playVideo()
      else player.pauseVideo()
      applied.playing = media.playing
    }
  }, [player, media.videoId, media.seekSeq, media.seekTo, media.playing])

  useEffect(() => {
    player?.setVolume(media.volume)
  }, [player, media.volume])

  useEffect(() => {
    if (!player || !soundUnlocked) return
    player.unMute()
    if (latestRef.current.media.playing) player.playVideo()
  }, [player, soundUnlocked])

  useEffect(() => {
    if (!player) return
    let lastTime = 0
    const timer = window.setInterval(() => {
      const { media, soundUnlocked, error, onTelemetry, onClipEnded } = latestRef.current
      const time = player.getCurrentTime() ?? 0
      const playerState = player.getPlayerState()
      if (!media.playing && playerState === PLAYER_STATE.playing) player.pauseVideo()
      // Only a continuous run of playback ends the clip; a manual jump past the end keeps playing.
      const playedThrough = time >= lastTime && time - lastTime < 1.5
      if (media.playing && media.end !== null && playedThrough && lastTime < media.end && time >= media.end) {
        player.pauseVideo()
        onClipEnded()
      }
      lastTime = time
      onTelemetry({
        videoId: media.videoId,
        time,
        duration: player.getDuration() ?? 0,
        playerState,
        error,
        soundUnlocked,
      })
    }, 400)
    return () => window.clearInterval(timer)
  }, [player])

  return (
    <div className={cx('media-stage', revealed && 'is-revealed')} aria-hidden={!revealed}>
      <div className="media-stage-video" ref={hostRef} />
      {revealed && children}
    </div>
  )
}

// Stand-in for the host console's preview: same frame and caption, a thumbnail instead of a player.
export function MediaPreview({ media, revealed, children }: { media: MediaIntent; revealed: boolean; children?: ReactNode }) {
  return (
    <div className={cx('media-stage', revealed && 'is-revealed')} aria-hidden={!revealed}>
      {media.videoId && (
        <img className="media-stage-thumbnail" src={`https://i.ytimg.com/vi/${media.videoId}/hqdefault.jpg`} alt="" />
      )}
      {revealed && children}
    </div>
  )
}
