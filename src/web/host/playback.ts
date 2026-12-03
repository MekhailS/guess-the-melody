import type { GameState, ScreenTelemetry } from '../../shared/types.ts'
import type { Presence } from '../use-game-connection.ts'
import { PLAYER_STATE, youtubeErrorText } from '../youtube-player.ts'

export type Tone = 'ok' | 'warn' | 'bad'

export function describeScreen(presence: Presence, telemetry: ScreenTelemetry | null): { text: string; tone: Tone } {
  if (presence.screens === 0) return { text: 'Screen not open', tone: 'bad' }
  if (presence.screens > 1) return { text: `${presence.screens} screens open — sound will double`, tone: 'warn' }
  if (!telemetry) return { text: 'Screen is loading…', tone: 'warn' }
  if (!telemetry.soundUnlocked) return { text: 'Click “Start the show” on the screen', tone: 'warn' }
  return { text: 'Screen ready', tone: 'ok' }
}

export function describePlayback(state: GameState, telemetry: ScreenTelemetry | null): { text: string; tone: Tone } {
  if (!state.media.videoId) return { text: 'This song has no link — play it live', tone: 'warn' }
  if (!telemetry || telemetry.videoId !== state.media.videoId) return { text: 'Screen is loading the video…', tone: 'warn' }
  if (telemetry.error !== null) return { text: youtubeErrorText(telemetry.error), tone: 'bad' }
  if (isClipFinished(state, telemetry)) return { text: 'Clip finished — Space plays it again', tone: 'ok' }
  switch (telemetry.playerState) {
    case PLAYER_STATE.playing:
      return { text: 'Playing', tone: 'ok' }
    case PLAYER_STATE.paused:
      return { text: 'Paused', tone: 'ok' }
    case PLAYER_STATE.buffering:
      return { text: 'Loading…', tone: 'warn' }
    case PLAYER_STATE.cued:
      return { text: 'Ready — press Space', tone: 'ok' }
    case PLAYER_STATE.ended:
      return { text: 'Video ended', tone: 'ok' }
    default:
      return state.media.playing
        ? { text: 'Won’t start — check that “Start the show” was clicked on the screen', tone: 'warn' }
        : { text: 'Waiting', tone: 'ok' }
  }
}

export function isClipFinished(state: GameState, telemetry: ScreenTelemetry | null): boolean {
  const { phase, media } = state
  return (
    phase.kind === 'song' &&
    phase.stage === 'guessing' &&
    !media.playing &&
    media.end !== null &&
    telemetry?.videoId === media.videoId &&
    telemetry.time >= media.end - 0.3
  )
}
