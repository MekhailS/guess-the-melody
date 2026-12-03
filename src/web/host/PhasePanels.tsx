import { roundName, standings } from '../../shared/game.ts'
import type { GameState } from '../../shared/types.ts'
import { formatScore, playerStyle } from '../ui.ts'
import type { SendCommand } from './HostPage.tsx'

export function RoundIntroPanel({ state, command }: { state: GameState; command: SendCommand }) {
  return (
    <section className="panel phase-panel">
      <p className="phase-panel-lead">
        The screen is showing the intro for <b>{roundName(state.round)}</b>
      </p>
      <button className="btn btn-primary btn-big" onClick={() => command({ type: 'showBoard' })}>
        Show the board <kbd>Enter</kbd>
      </button>
    </section>
  )
}

export function FinalPanel({ state, command }: { state: GameState; command: SendCommand }) {
  return (
    <section className="panel phase-panel">
      <p className="phase-panel-lead">The screen is showing the final scores</p>
      <ol className="final-standings">
        {standings(state).map(({ player, score, place }) => (
          <li key={player.id} style={playerStyle(player.color)}>
            <span>{place}</span>
            <b>{player.name}</b>
            <span>{formatScore(score)}</span>
          </li>
        ))}
      </ol>
      <button className="btn btn-big" onClick={() => command({ type: 'showBoard' })}>
        Back to the board
      </button>
    </section>
  )
}
