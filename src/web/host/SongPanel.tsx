import { clipVideoId, revealVideoId, songAt, themeAt } from '../../shared/game.ts'
import { formatTime } from '../../shared/time.ts'
import type { GameState, Phase, ScreenTelemetry } from '../../shared/types.ts'
import { cx, playerStyle } from '../ui.ts'
import type { Presence } from '../use-game-connection.ts'
import type { SendCommand } from './HostPage.tsx'
import { describePlayback, describeScreen, isClipFinished } from './playback.ts'

type SongPhase = Extract<Phase, { kind: 'song' }>

const STAGES: { stage: SongPhase['stage']; label: string }[] = [
  { stage: 'intro', label: 'Intro' },
  { stage: 'guessing', label: 'Guessing' },
  { stage: 'reveal', label: 'Answer' },
]

export function SongPanel({
  state,
  phase,
  telemetry,
  presence,
  command,
}: {
  state: GameState
  phase: SongPhase
  telemetry: ScreenTelemetry | null
  presence: Presence
  command: SendCommand
}) {
  const theme = themeAt(state.pack, phase.cell)
  const song = songAt(state.pack, phase.cell)
  if (!theme || !song) return null
  const answering = state.players.find((player) => player.id === phase.answeringId)
  const screen = describeScreen(presence, telemetry)

  return (
    <section className="panel song-panel">
      <header className="song-panel-head">
        <span className="song-panel-cell">
          {theme.name} <em>{song.points}</em>
        </span>
        <ol className="stage-steps">
          {STAGES.map(({ stage, label }) => (
            <li key={stage} className={cx('stage-step', stage === phase.stage && 'is-current')}>
              {label}
            </li>
          ))}
        </ol>
        {phase.stage !== 'reveal' && (
          <button className="btn btn-ghost btn-small" onClick={() => command({ type: 'returnCell' })} title="Close without marking the song as played">
            Put back on board
          </button>
        )}
      </header>

      <div className="song-panel-answer">{song.answer || song.title || 'No answer filled in'}</div>
      {song.answer && song.title && <div className="song-panel-title">{song.title}</div>}
      {song.note && <div className="song-panel-note">{song.note}</div>}

      {screen.tone !== 'ok' && <div className={cx('screen-warning', `tone-${screen.tone}`)}>{screen.text}</div>}

      <Transport state={state} phase={phase} telemetry={telemetry} command={command} />

      <div className={cx('answering-bar', answering && 'is-active')} style={answering ? playerStyle(answering.color) : undefined}>
        {answering ? (
          <>
            <span className="answering-bar-label">
              <b>{answering.name}</b> is answering
            </span>
            <button className="btn btn-correct" onClick={() => command({ type: 'judge', playerId: answering.id, correct: true })}>
              Correct +{song.points} <kbd>Enter</kbd>
            </button>
            <button className="btn btn-wrong" onClick={() => command({ type: 'judge', playerId: answering.id, correct: false })}>
              Wrong −{song.points} <kbd>⌫</kbd>
            </button>
            <button className="btn btn-ghost" onClick={() => command({ type: 'selectAnswering', playerId: null })}>
              Cancel <kbd>Esc</kbd>
            </button>
          </>
        ) : (
          <span className="hint">Someone clapped? Press their number — the music pauses and their name shows on the screen.</span>
        )}
      </div>

      <div className="song-panel-actions">
        {phase.stage === 'reveal' ? (
          <button className="btn btn-primary btn-big" onClick={() => command({ type: 'backToBoard' })}>
            Back to the board <kbd>Esc</kbd>
          </button>
        ) : (
          <button className="btn btn-primary btn-big" onClick={() => command({ type: 'reveal' })}>
            Reveal the answer <kbd>R</kbd>
          </button>
        )}
      </div>
    </section>
  )
}

function Transport({
  state,
  phase,
  telemetry,
  command,
}: {
  state: GameState
  phase: SongPhase
  telemetry: ScreenTelemetry | null
  command: SendCommand
}) {
  const song = songAt(state.pack, phase.cell)!
  const media = state.media
  const live = telemetry?.videoId === media.videoId ? telemetry : null
  const time = live?.time ?? media.seekTo
  const duration = live?.duration ?? 0
  const status = describePlayback(state, telemetry)
  const clipFinished = isClipFinished(state, telemetry)
  const isReveal = phase.stage === 'reveal'
  const sameVideo = clipVideoId(song) === revealVideoId(song)
  const range: [number, number] | null =
    !isReveal ? [song.clipStart, song.clipEnd ?? song.clipStart] : null
  const revealMarker = isReveal || sameVideo ? song.revealStart : null

  const playLabel = media.playing ? 'Pause' : clipFinished ? 'Play again' : phase.stage === 'intro' ? 'Play' : 'Resume'

  return (
    <div className="transport">
      <div className="transport-buttons">
        <button
          className={cx('btn btn-big transport-play', !media.playing && 'btn-primary')}
          onClick={() => command(clipFinished ? { type: 'restartMedia' } : { type: 'togglePlay' })}
        >
          {media.playing ? '❚❚' : '▶'} {playLabel} <kbd>Space</kbd>
        </button>
        <button className="btn" onClick={() => command({ type: 'restartMedia' })} title={isReveal ? 'From the answer start' : 'From the clip start'}>
          ⟲ Restart
        </button>
        <button className="btn" onClick={() => command({ type: 'seek', to: time - 5 })}>
          −5 s <kbd>←</kbd>
        </button>
        <button className="btn" onClick={() => command({ type: 'seek', to: time + 5 })}>
          +5 s <kbd>→</kbd>
        </button>
      </div>

      <ProgressBar
        time={time}
        duration={duration}
        range={range}
        marker={revealMarker}
        onSeek={(to) => command({ type: 'seek', to })}
      />

      <div className="transport-meta">
        <span className={cx('transport-status', `tone-${status.tone}`)}>{status.text}</span>
        <span className="transport-time">
          {formatTime(time)}
          {duration > 0 && ` / ${formatTime(duration)}`}
          {!isReveal && ` · clip ${formatTime(song.clipStart)}–${song.clipEnd !== null ? formatTime(song.clipEnd) : 'end'}`}
          {isReveal && ` · answer from ${formatTime(song.revealStart)}`}
        </span>
        <label className="volume">
          Volume
          <input
            type="range"
            min={0}
            max={100}
            value={media.volume}
            onChange={(event) => command({ type: 'setVolume', volume: Number(event.target.value) })}
          />
        </label>
      </div>
    </div>
  )
}

function ProgressBar({
  time,
  duration,
  range,
  marker,
  onSeek,
}: {
  time: number
  duration: number
  range: [number, number] | null
  marker: number | null
  onSeek: (to: number) => void
}) {
  const percent = (value: number) => `${duration > 0 ? Math.min(100, (value / duration) * 100) : 0}%`
  return (
    <div
      className="progress"
      role="slider"
      aria-label="Video position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      onClick={(event) => {
        if (duration <= 0) return
        const rect = event.currentTarget.getBoundingClientRect()
        onSeek(((event.clientX - rect.left) / rect.width) * duration)
      }}
    >
      {range && range[1] > range[0] && (
        <div className="progress-range" style={{ left: percent(range[0]), width: `calc(${percent(range[1])} - ${percent(range[0])})` }} />
      )}
      <div className="progress-fill" style={{ width: percent(time) }} />
      {marker !== null && duration > 0 && <div className="progress-marker" style={{ left: percent(marker) }} title="The answer is revealed from here" />}
    </div>
  )
}
