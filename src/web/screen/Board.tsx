import { Fragment, type CSSProperties } from 'react'
import { cellKey, cellWinnerId, roundThemes } from '../../shared/game.ts'
import type { GameState, Pack } from '../../shared/types.ts'
import { MarqueeFrame } from '../MarqueeFrame.tsx'
import { cx, formatDelta, playerStyle } from '../ui.ts'

export function Board({ state, pack }: { state: GameState; pack: Pack }) {
  const themes = roundThemes(state, pack)
  if (themes.length === 0) return null
  const columns = Math.max(1, ...themes.map(({ theme }) => theme.songs.length))
  const playerById = new Map(state.players.map((player) => [player.id, player]))

  return (
    <div className="board-area">
      <MarqueeFrame className="board-frame">
        <div className="board" style={{ '--song-columns': columns, '--theme-rows': themes.length } as CSSProperties}>
          {themes.map(({ index: themeIndex, theme }) => (
            <Fragment key={themeIndex}>
              <div className="board-theme">{theme.name}</div>
              {Array.from({ length: columns }, (_, songIndex) => {
                const song = theme.songs[songIndex]
                if (!song) return <div key={songIndex} className="board-cell is-empty" />
                const key = cellKey({ theme: themeIndex, song: songIndex })
                if (!state.played.includes(key)) {
                  return (
                    <div key={songIndex} className="board-cell">
                      <span className="board-cell-points gold-text">{song.points}</span>
                    </div>
                  )
                }
                const winner = playerById.get(cellWinnerId(state.log, key) ?? '')
                return (
                  <div key={songIndex} className="board-cell is-played" style={winner ? playerStyle(winner.color) : undefined}>
                    <span className="board-cell-played-points">{song.points}</span>
                    {winner ? (
                      <span className="board-cell-winner">{winner.name}</span>
                    ) : (
                      <span className="board-cell-nobody">nobody</span>
                    )}
                  </div>
                )
              })}
            </Fragment>
          ))}
        </div>
      </MarqueeFrame>
      <ScoreTicker state={state} />
    </div>
  )
}

function ScoreTicker({ state }: { state: GameState }) {
  const playerById = new Map(state.players.map((player) => [player.id, player]))
  const recent = state.log.slice(-4).reverse()
  if (recent.length === 0) return <div className="ticker" />
  return (
    <div className="ticker">
      {recent.map((event) => {
        const player = playerById.get(event.playerId)
        if (!player) return null
        return (
          <span key={event.id} className={cx('ticker-item', event.undone && 'is-undone')} style={playerStyle(player.color)}>
            <b className={cx('ticker-delta', event.delta < 0 && 'is-negative')}>{formatDelta(event.delta)}</b>
            <span className="ticker-name">{player.name}</span>
            <span className="ticker-label">{event.undone ? 'undone' : event.label}</span>
          </span>
        )
      })}
    </div>
  )
}
