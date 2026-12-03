import { cellKey, scoresByPlayer, wrongPlayerIds } from '../../shared/game.ts'
import type { GameState, Player } from '../../shared/types.ts'
import { useAnimatedNumber, useRecentDelta } from '../score-animation.ts'
import { cx, formatDelta, formatScore, playerStyle } from '../ui.ts'

export function Podiums({ state }: { state: GameState }) {
  const scores = scoresByPlayer(state)
  const phase = state.phase
  const wrong = phase.kind === 'song' ? wrongPlayerIds(state.log, cellKey(phase.cell)) : new Set<string>()
  if (state.players.length === 0) return <div className="podiums" />
  return (
    <div className="podiums">
      {state.players.map((player) => (
        <Podium
          key={player.id}
          player={player}
          score={scores.get(player.id) ?? 0}
          choosing={phase.kind === 'board' && state.chooserId === player.id}
          answering={phase.kind === 'song' && phase.answeringId === player.id}
          missed={phase.kind === 'song' && phase.stage !== 'reveal' && wrong.has(player.id)}
        />
      ))}
    </div>
  )
}

type PodiumProps = { player: Player; score: number; choosing: boolean; answering: boolean; missed: boolean }

function Podium({ player, score, choosing, answering, missed }: PodiumProps) {
  const shownScore = useAnimatedNumber(score)
  const delta = useRecentDelta(score)
  return (
    <div
      className={cx('podium', choosing && 'is-choosing', answering && 'is-answering', missed && 'is-missed')}
      style={playerStyle(player.color)}
    >
      {choosing && <div className="podium-tag">picks next</div>}
      <div className="podium-lamp" />
      <div className="podium-name">{player.name}</div>
      <div className={cx('podium-score', score < 0 && 'is-negative')}>{formatScore(shownScore)}</div>
      {missed && <div className="podium-missed">missed</div>}
      {delta && (
        <div key={delta.id} className={cx('podium-delta', delta.value < 0 && 'is-negative')}>
          {formatDelta(delta.value)}
        </div>
      )}
    </div>
  )
}
