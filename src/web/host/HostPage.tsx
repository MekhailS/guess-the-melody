import './host.css'
import { useCallback, useEffect, useRef } from 'react'
import { roundName } from '../../shared/game.ts'
import type { GameState, HostCommand, ScreenTelemetry } from '../../shared/types.ts'
import { openScreenWindow } from '../screen-window.ts'
import { cx, isEditableTarget } from '../ui.ts'
import { useGameConnection, type Presence } from '../use-game-connection.ts'
import { BoardPanel } from './BoardPanel.tsx'
import { LogPanel, ShortcutsHelp } from './LogPanel.tsx'
import { FinalPanel, RoundIntroPanel } from './PhasePanels.tsx'
import { PlayersPanel } from './PlayersPanel.tsx'
import { ScreenPreviewPanel } from './ScreenPreviewPanel.tsx'
import { describeScreen, isClipFinished } from './playback.ts'
import { SetupPanel } from './SetupPanel.tsx'
import { SongPanel } from './SongPanel.tsx'

export type SendCommand = (command: HostCommand) => void

export function HostPage() {
  const { state, telemetry, presence, connected, error, clearError, send } = useGameConnection('host')
  const command: SendCommand = useCallback((hostCommand) => send({ type: 'command', command: hostCommand }), [send])
  useHostShortcuts(state, telemetry, command)

  if (!state) return <div className="host-loading">Connecting to the server…</div>
  const phase = state.phase

  return (
    <div className="host">
      <HostHeader state={state} telemetry={telemetry} presence={presence} connected={connected} command={command} />
      <aside className="host-players">
        <PlayersPanel state={state} command={command} />
      </aside>
      <main className="host-main">
        {phase.kind === 'setup' && <SetupPanel state={state} presence={presence} telemetry={telemetry} command={command} />}
        {phase.kind === 'roundIntro' && <RoundIntroPanel state={state} command={command} />}
        {phase.kind === 'board' && <BoardPanel state={state} command={command} />}
        {phase.kind === 'song' && (
          <SongPanel state={state} phase={phase} telemetry={telemetry} presence={presence} command={command} />
        )}
        {phase.kind === 'final' && <FinalPanel state={state} command={command} />}
      </main>
      <aside className="host-side">
        <ScreenPreviewPanel />
        <LogPanel state={state} command={command} />
        <ShortcutsHelp />
      </aside>
      {error && (
        <button className="host-toast" onClick={clearError}>
          {error}
        </button>
      )}
    </div>
  )
}

function HostHeader({
  state,
  telemetry,
  presence,
  connected,
  command,
}: {
  state: GameState
  telemetry: ScreenTelemetry | null
  presence: Presence
  connected: boolean
  command: SendCommand
}) {
  const screen = connected ? describeScreen(presence, telemetry) : { text: 'No connection to the server', tone: 'bad' as const }
  const inGame = state.phase.kind !== 'setup' && state.pack

  return (
    <header className="host-header">
      <div className="host-brand">
        <span className="host-logo">Guess the Melody</span>
        <span className="host-pack-title">{state.pack?.title ?? 'no pack selected'}</span>
      </div>
      {inGame && (
        <nav className="round-tabs" aria-label="Rounds">
          {state.rounds.map((_, index) => (
            <button
              key={index}
              className={cx('round-tab', index === state.round && state.phase.kind !== 'final' && 'is-current')}
              onClick={() => command({ type: 'startRound', round: index })}
            >
              {roundName(index)}
            </button>
          ))}
          <button
            className={cx('round-tab', state.phase.kind === 'final' && 'is-current')}
            onClick={() => command({ type: 'showFinal' })}
          >
            Final scores
          </button>
        </nav>
      )}
      <div className="host-tools">
        <span className={cx('status-pill', `tone-${screen.tone}`)}>{screen.text}</span>
        <button className="btn btn-ghost" onClick={openScreenWindow}>
          Open screen
        </button>
        <a className="btn btn-ghost" href="/editor" target="guess-melody-editor">
          Editor
        </a>
        {state.packId && (
          <button
            className="btn btn-ghost"
            title="Pull in edits from the editor without resetting scores"
            onClick={() => command({ type: 'loadPack', packId: state.packId! })}
          >
            Reload pack
          </button>
        )}
        {inGame && (
          <button
            className="btn btn-ghost btn-danger"
            onClick={() => window.confirm('Reset all scores and go back to pack selection?') && command({ type: 'newGame' })}
          >
            New game
          </button>
        )}
      </div>
    </header>
  )
}

function useHostShortcuts(state: GameState | null, telemetry: ScreenTelemetry | null, command: SendCommand) {
  // "1 then Enter" is often faster than the server round trip, so remember the pick locally.
  const answeringRef = useRef<string | null>(null)
  const serverAnsweringId = state?.phase.kind === 'song' ? state.phase.answeringId : null
  useEffect(() => {
    answeringRef.current = serverAnsweringId
  }, [serverAnsweringId])

  useEffect(() => {
    if (!state) return
    const currentState = state
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || isEditableTarget(event.target)) return
      if (handleShortcut(event, currentState, telemetry, command, answeringRef)) event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state, telemetry, command])
}

function handleShortcut(
  event: KeyboardEvent,
  state: GameState,
  telemetry: ScreenTelemetry | null,
  command: SendCommand,
  answeringRef: { current: string | null },
): boolean {
  const phase = state.phase
  if ((event.metaKey || event.ctrlKey) && event.code === 'KeyZ') {
    command({ type: 'undoLastScoreEvent' })
    return true
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return false
  if (phase.kind === 'roundIntro' && (event.code === 'Enter' || event.code === 'NumpadEnter')) {
    command({ type: 'showBoard' })
    return true
  }
  if (phase.kind !== 'song') return false

  const answeringId = answeringRef.current
  const selectAnswering = (playerId: string | null) => {
    answeringRef.current = playerId
    command({ type: 'selectAnswering', playerId })
  }
  const judge = (correct: boolean) => {
    if (!answeringId) return
    answeringRef.current = null
    command({ type: 'judge', playerId: answeringId, correct })
  }

  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)
  if (digit) {
    const player = state.players[Number(digit[1]) - 1]
    if (player) selectAnswering(answeringId === player.id ? null : player.id)
    return true
  }

  switch (event.code) {
    case 'Space':
      command(isClipFinished(state, telemetry) ? { type: 'restartMedia' } : { type: 'togglePlay' })
      return true
    case 'Enter':
    case 'NumpadEnter':
      judge(true)
      return true
    case 'Backspace':
    case 'Delete':
      judge(false)
      return true
    case 'Escape':
      if (answeringId) selectAnswering(null)
      else if (phase.stage === 'reveal') command({ type: 'backToBoard' })
      return true
    case 'KeyR':
      if (phase.stage !== 'reveal') command({ type: 'reveal' })
      return true
    case 'ArrowLeft':
    case 'ArrowRight': {
      const from = telemetry?.videoId === state.media.videoId ? telemetry.time : state.media.seekTo
      command({ type: 'seek', to: from + (event.code === 'ArrowLeft' ? -5 : 5) })
      return true
    }
    default:
      return false
  }
}
