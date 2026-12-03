import type { GameState } from '../../shared/types.ts'
import { cx, formatDelta, playerStyle } from '../ui.ts'
import type { SendCommand } from './HostPage.tsx'

export function LogPanel({ state, command }: { state: GameState; command: SendCommand }) {
  const playerById = new Map(state.players.map((player) => [player.id, player]))
  const events = [...state.log].reverse()
  const canUndo = state.log.some((event) => !event.undone)

  return (
    <section className="panel log-panel">
      <header className="panel-head">
        <h2>Score log</h2>
        <button className="btn btn-ghost btn-small" disabled={!canUndo} onClick={() => command({ type: 'undoLastScoreEvent' })}>
          Undo <kbd>⌘Z</kbd>
        </button>
      </header>
      {events.length === 0 ? (
        <p className="hint">Every score change shows up here. You can undo any of them — the screen shows it too.</p>
      ) : (
        <ol className="log-list">
          {events.map((event) => {
            const player = playerById.get(event.playerId)
            return (
              <li key={event.id} className={cx('log-item', event.undone && 'is-undone')} style={player ? playerStyle(player.color) : undefined}>
                <span className={cx('log-delta', event.delta < 0 && 'is-negative')}>{formatDelta(event.delta)}</span>
                <span className="log-text">
                  <span className="log-player">{player?.name ?? '—'}</span>
                  <span className="log-label">{event.label}</span>
                </span>
                <button
                  className="btn btn-ghost btn-small"
                  title={event.undone ? 'Restore this score change' : 'Undo this score change'}
                  onClick={() => command({ type: 'toggleScoreEvent', eventId: event.id })}
                >
                  {event.undone ? 'Restore' : 'Undo'}
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

const SHORTCUTS: [string, string][] = [
  ['Space', 'play / pause'],
  ['1–9', 'who clapped (pauses)'],
  ['Enter', 'correct'],
  ['⌫', 'wrong'],
  ['R', 'reveal the answer'],
  ['Esc', 'cancel / back to board'],
  ['← →', '∓5 seconds'],
  ['⌘Z', 'undo last score'],
]

export function ShortcutsHelp() {
  return (
    <section className="panel shortcuts-panel">
      <header className="panel-head">
        <h2>Keys</h2>
      </header>
      <dl className="shortcuts">
        {SHORTCUTS.map(([key, action]) => (
          <div key={key} className="shortcut">
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
