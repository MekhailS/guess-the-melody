import type { CSSProperties } from 'react'
import { cellKey, correctPlayerIds, songAt, themeAt, wrongPlayerIds } from '../../shared/game.ts'
import type { CellRef, GameState, Player } from '../../shared/types.ts'
import { cx, formatDelta, playerStyle } from '../ui.ts'

const LIGHT_COLUMNS = Array.from({ length: 31 }, (_, index) => {
  // Deterministic jitter so every column breathes at its own pace.
  const noise = (seed: number) => (Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453) % 1
  const wave = Math.abs(noise(1))
  return {
    duration: `${0.32 + Math.abs(noise(2)) * 0.5}s`,
    delay: `${-Math.abs(noise(3)) * 0.8}s`,
    low: (0.08 + wave * 0.2).toFixed(2),
    high: (0.45 + Math.abs(noise(4)) * 0.55).toFixed(2),
  }
})

function LightWall({ active }: { active: boolean }) {
  return (
    <div className={cx('light-wall', active && 'is-active')} aria-hidden>
      {LIGHT_COLUMNS.map((column, index) => (
        <div
          key={index}
          className="light-column"
          style={
            {
              '--duration': column.duration,
              '--delay': column.delay,
              '--low': column.low,
              '--high': column.high,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

export function SongView({ state, cell, answeringId }: { state: GameState; cell: CellRef; answeringId: string | null }) {
  const theme = themeAt(state.pack, cell)
  const song = songAt(state.pack, cell)
  if (!theme || !song) return null
  const missedNames = state.players
    .filter((player) => wrongPlayerIds(state.log, cellKey(cell)).has(player.id))
    .map((player) => player.name)
  const answering = state.players.find((player) => player.id === answeringId)
  const playing = state.media.playing && !answering

  return (
    <div className={cx('song-view', answering && 'has-answering')}>
      <div className="song-view-theme">{theme.name}</div>
      {theme.description && <div className="song-view-description">{theme.description}</div>}
      <div className="song-view-points" key={cellKey(cell)}>
        <span className="gold-text">{song.points}</span>
      </div>
      <LightWall active={playing} />
      <div className="song-view-missed">{missedNames.length > 0 && `Missed: ${missedNames.join(', ')}`}</div>
      {answering && (
        <div className="answering" style={playerStyle(answering.color)}>
          <span className="answering-label">answering</span>
          <span className="answering-name">{answering.name}</span>
        </div>
      )}
    </div>
  )
}

export function RevealCaption({ state, cell }: { state: GameState; cell: CellRef }) {
  const song = songAt(state.pack, cell)
  if (!song) return null
  const winners = correctPlayerIds(state.log, cellKey(cell))
    .map((id) => state.players.find((player) => player.id === id))
    .filter((player) => player !== undefined)
  const misses = missesForCell(state, cellKey(cell))
  const headline = song.answer || song.title
  const subline = song.answer && song.title !== song.answer ? song.title : ''

  return (
    <div className="reveal-caption">
      <div className="reveal-caption-text">
        <div className="reveal-answer gold-text">{headline}</div>
        {subline && <div className="reveal-title">{subline}</div>}
      </div>
      <div className="reveal-result">
        {winners.length > 0 ? (
          winners.map((player) => (
            <span key={player.id} className="reveal-winner" style={playerStyle(player.color)}>
              +{song.points} {player.name}
            </span>
          ))
        ) : (
          <span className="reveal-nobody">nobody got it</span>
        )}
        {misses.length > 0 && (
          <div className="reveal-misses">
            {misses.map(({ player, delta }) => (
              <span key={player.id} className="reveal-miss" style={playerStyle(player.color)}>
                <b>{formatDelta(delta)}</b> {player.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Wrong answers on this song, one entry per player (a second wrong try adds up).
function missesForCell(state: GameState, key: string): { player: Player; delta: number }[] {
  const totals = new Map<string, number>()
  for (const event of state.log) {
    if (event.cell === key && event.kind === 'wrong' && !event.undone) {
      totals.set(event.playerId, (totals.get(event.playerId) ?? 0) + event.delta)
    }
  }
  return [...totals].flatMap(([playerId, delta]) => {
    const player = state.players.find((candidate) => candidate.id === playerId)
    return player ? [{ player, delta }] : []
  })
}
