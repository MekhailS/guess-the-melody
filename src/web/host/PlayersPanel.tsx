import { useState } from 'react'
import { cellKey, correctPlayerIds, scoresByPlayer, songAt, wrongPlayerIds } from '../../shared/game.ts'
import type { GameState, Player, Song } from '../../shared/types.ts'
import { cx, formatScore, playerStyle } from '../ui.ts'
import type { SendCommand } from './HostPage.tsx'

export function PlayersPanel({ state, command }: { state: GameState; command: SendCommand }) {
  const [editing, setEditing] = useState(false)
  const phase = state.phase
  const isSetup = phase.kind === 'setup'
  const editable = isSetup || editing
  const scores = scoresByPlayer(state)
  const song = phase.kind === 'song' ? songAt(state.pack, phase.cell) : null
  const key = phase.kind === 'song' ? cellKey(phase.cell) : null
  const missed = key ? wrongPlayerIds(state.log, key) : new Set<string>()
  const guessed = new Set(key ? correctPlayerIds(state.log, key) : [])

  return (
    <section className="panel players-panel">
      <header className="panel-head">
        <h2>Players</h2>
        {!isSetup && (
          <button className="btn btn-ghost btn-small" onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </header>
      <ol className="player-list">
        {state.players.map((player, index) => (
          <PlayerRow
            key={player.id}
            player={player}
            index={index}
            total={state.players.length}
            score={scores.get(player.id) ?? 0}
            song={song}
            editable={editable}
            isChooser={state.chooserId === player.id}
            isAnswering={phase.kind === 'song' && phase.answeringId === player.id}
            missed={missed.has(player.id)}
            guessed={guessed.has(player.id)}
            command={command}
          />
        ))}
      </ol>
      {editable && <AddPlayerForm command={command} />}
      {state.players.length === 0 && (
        <p className="hint">Add people in seating order — when nobody guesses, the pick passes to the next player in this list.</p>
      )}
    </section>
  )
}

type PlayerRowProps = {
  player: Player
  index: number
  total: number
  score: number
  song: Song | null
  editable: boolean
  isChooser: boolean
  isAnswering: boolean
  missed: boolean
  guessed: boolean
  command: SendCommand
}

function PlayerRow({
  player,
  index,
  total,
  score,
  song,
  editable,
  isChooser,
  isAnswering,
  missed,
  guessed,
  command,
}: PlayerRowProps) {
  const [adjusting, setAdjusting] = useState(false)

  return (
    <li className={cx('player-row', isAnswering && 'is-answering')} style={playerStyle(player.color)}>
      <div className="player-row-main">
        <span className="player-key">{index < 9 ? index + 1 : ''}</span>
        {editable ? (
          <input
            key={player.name}
            className="input player-name-input"
            defaultValue={player.name}
            aria-label="Player name"
            onBlur={(event) => {
              if (event.target.value.trim() !== player.name) {
                command({ type: 'renamePlayer', playerId: player.id, name: event.target.value })
              }
            }}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
        ) : (
          <button
            className="player-name"
            disabled={!song}
            title={song ? 'This player is answering' : undefined}
            onClick={() => command({ type: 'selectAnswering', playerId: isAnswering ? null : player.id })}
          >
            {player.name}
          </button>
        )}
        {missed && <span className="badge badge-missed">missed</span>}
        {guessed && <span className="badge badge-guessed">got it</span>}
        <span className={cx('player-score', score < 0 && 'is-negative')}>{formatScore(score)}</span>
      </div>

      <div className="player-row-actions">
        {editable ? (
          <>
            <button className="btn btn-small" disabled={index === 0} onClick={() => command({ type: 'movePlayer', playerId: player.id, offset: -1 })} aria-label="Move up">
              ↑
            </button>
            <button className="btn btn-small" disabled={index === total - 1} onClick={() => command({ type: 'movePlayer', playerId: player.id, offset: 1 })} aria-label="Move down">
              ↓
            </button>
            <button
              className="btn btn-small btn-ghost btn-danger"
              onClick={() =>
                window.confirm(`Remove ${player.name} along with their score?`) &&
                command({ type: 'removePlayer', playerId: player.id })
              }
            >
              Remove
            </button>
          </>
        ) : (
          <>
            {song && (
              <>
                <button className="btn btn-small btn-correct" onClick={() => command({ type: 'judge', playerId: player.id, correct: true })}>
                  Correct +{song.points}
                </button>
                <button className="btn btn-small btn-wrong" onClick={() => command({ type: 'judge', playerId: player.id, correct: false })}>
                  Wrong −{song.points}
                </button>
              </>
            )}
            <button
              className={cx('btn btn-small', isChooser ? 'chooser-on' : 'btn-ghost')}
              title="Who picks the next song"
              onClick={() => command({ type: 'setChooser', playerId: player.id })}
            >
              {isChooser ? '★ picks next' : '☆'}
            </button>
            <button className="btn btn-small btn-ghost" onClick={() => setAdjusting(!adjusting)} title="Add or remove points by hand">
              ±
            </button>
          </>
        )}
      </div>

      {adjusting && !editable && (
        <AdjustScoreForm
          onSubmit={(delta) => {
            command({ type: 'adjustScore', playerId: player.id, delta })
            setAdjusting(false)
          }}
          onCancel={() => setAdjusting(false)}
        />
      )}
    </li>
  )
}

function AdjustScoreForm({ onSubmit, onCancel }: { onSubmit: (delta: number) => void; onCancel: () => void }) {
  const [value, setValue] = useState('')
  const delta = Number(value.replace('−', '-'))
  return (
    <form
      className="adjust-form"
      onSubmit={(event) => {
        event.preventDefault()
        if (Number.isFinite(delta) && delta !== 0) onSubmit(delta)
      }}
    >
      <input
        autoFocus
        className="input"
        inputMode="numeric"
        placeholder="e.g. −100"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      />
      <button className="btn btn-small" type="button" onClick={() => onSubmit(-100)}>
        −100
      </button>
      <button className="btn btn-small" type="button" onClick={() => onSubmit(100)}>
        +100
      </button>
      <button className="btn btn-small btn-primary" type="submit" disabled={!Number.isFinite(delta) || delta === 0}>
        OK
      </button>
    </form>
  )
}

function AddPlayerForm({ command }: { command: SendCommand }) {
  const [name, setName] = useState('')
  return (
    <form
      className="add-player"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        command({ type: 'addPlayer', name })
        setName('')
      }}
    >
      <input className="input" placeholder="Player name" value={name} onChange={(event) => setName(event.target.value)} />
      <button className="btn" type="submit" disabled={!name.trim()}>
        Add
      </button>
    </form>
  )
}
