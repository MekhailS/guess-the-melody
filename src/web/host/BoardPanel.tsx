import { Fragment, type CSSProperties } from 'react'
import { cellKey, cellWinnerId, isRoundComplete, roundName, roundThemes } from '../../shared/game.ts'
import type { GameState } from '../../shared/types.ts'
import { cx, playerStyle } from '../ui.ts'
import type { SendCommand } from './HostPage.tsx'

export function BoardPanel({ state, command }: { state: GameState; command: SendCommand }) {
  if (!state.pack) return null
  const themes = roundThemes(state, state.pack)
  const columns = Math.max(1, ...themes.map(({ theme }) => theme.songs.length))
  const playerById = new Map(state.players.map((player) => [player.id, player]))
  const chooser = playerById.get(state.chooserId ?? '')
  const complete = isRoundComplete(state)
  const hasNextRound = state.round + 1 < state.rounds.length

  return (
    <section className="panel host-board">
      <header className="panel-head">
        <h2>{roundName(state.round)}</h2>
        <span className="chooser-line">
          Picks next:{' '}
          {chooser ? <b style={playerStyle(chooser.color)}>{chooser.name}</b> : <b>—</b>}
        </span>
      </header>

      {complete && (
        <div className="round-complete">
          <span>Round complete.</span>
          {hasNextRound ? (
            <button className="btn btn-primary" onClick={() => command({ type: 'startRound', round: state.round + 1 })}>
              Next round
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => command({ type: 'showFinal' })}>
              Show final scores
            </button>
          )}
        </div>
      )}

      {themes.length === 0 && <p className="hint">This round has no themes. Start a new game to plan the rounds again.</p>}

      <div className="host-board-grid" style={{ '--song-columns': columns } as CSSProperties}>
        {themes.map(({ index: themeIndex, theme }) => (
          <Fragment key={themeIndex}>
            <div className="host-board-theme">
              <span>{theme.name || 'Untitled'}</span>
              {theme.description && <small>{theme.description}</small>}
            </div>
            {Array.from({ length: columns }, (_, songIndex) => {
              const song = theme.songs[songIndex]
              if (!song) return <div key={songIndex} />
              const cell = { theme: themeIndex, song: songIndex }
              const played = state.played.includes(cellKey(cell))
              const winner = played ? playerById.get(cellWinnerId(state.log, cellKey(cell)) ?? '') : undefined
              return (
                <button
                  key={songIndex}
                  className={cx('host-cell', played && 'is-played', !song.youtube && 'is-without-link')}
                  style={winner ? playerStyle(winner.color) : undefined}
                  title={song.youtube ? undefined : 'No YouTube link'}
                  onClick={() => {
                    if (played && !window.confirm('This song was already played. Open it again?')) return
                    command({ type: 'openCell', cell })
                  }}
                >
                  <span className="host-cell-points">{song.points}</span>
                  <span className="host-cell-answer">{song.answer || song.title || '—'}</span>
                  {played && <span className="host-cell-winner">{winner ? winner.name : 'nobody'}</span>}
                </button>
              )
            })}
          </Fragment>
        ))}
      </div>
      <p className="hint">Click the cell the picker calls out — it opens on the screen.</p>
    </section>
  )
}
