import { type ReactNode, useEffect, useState } from 'react'
import { planRounds, roundName, themeOrder, themesPerRound } from '../../shared/game.ts'
import type { GameState, Pack, PackSummary, ScreenTelemetry } from '../../shared/types.ts'
import { fetchPackSummaries } from '../api.ts'
import { openScreenWindow } from '../screen-window.ts'
import { cx, plural } from '../ui.ts'
import type { Presence } from '../use-game-connection.ts'
import type { SendCommand } from './HostPage.tsx'

const DEMO_PACK_ID = 'demo'
const DEMO_PLAYERS = ['Alex', 'Sam', 'Jordan', 'Taylor']

export function describePack(summary: PackSummary): string {
  if (summary.error) return `Can’t read it: ${summary.error}`
  return `${plural(summary.themeCount, 'theme')} · ${plural(summary.songCount, 'song')}`
}

type SetupPanelProps = {
  state: GameState
  presence: Presence
  telemetry: ScreenTelemetry | null
  command: SendCommand
}

export function SetupPanel({ state, presence, telemetry, command }: SetupPanelProps) {
  const [packs, setPacks] = useState<PackSummary[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    fetchPackSummaries().then(setPacks, (error: Error) => setLoadError(error.message))
  }, [])

  const playerCount = state.players.length
  const screenOpen = presence.screens > 0
  const soundOn = Boolean(telemetry?.soundUnlocked)
  const rounds = planRounds(state)
  const demoAvailable = packs?.some((summary) => summary.id === DEMO_PACK_ID) ?? false
  const demoReady = state.packId === DEMO_PACK_ID && playerCount > 0 && screenOpen
  const canStart = playerCount > 0 && rounds.length > 0

  function startDemo() {
    if (playerCount === 0) for (const name of DEMO_PLAYERS) command({ type: 'addPlayer', name })
    command({ type: 'loadPack', packId: DEMO_PACK_ID })
    openScreenWindow()
  }

  return (
    <section className="panel setup">
      {demoAvailable && !demoReady && (
        <div className="demo-callout">
          <div>
            <b>First time here? Try the demo.</b>
            <p className="hint">One click adds four sample players, loads the demo pack and opens the audience screen.</p>
          </div>
          <button className="btn btn-primary btn-big" onClick={startDemo}>
            Try the demo
          </button>
        </div>
      )}

      <ol className="setup-steps">
        <SetupStep number={1} done={playerCount > 0} title="Add players">
          <p className="hint">
            Type each name in the Players panel on the left, in seating order — when nobody guesses, the pick passes down
            this list.{playerCount > 0 && ` ${plural(playerCount, 'player')} so far.`}
          </p>
        </SetupStep>

        <SetupStep number={2} done={Boolean(state.pack)} title="Pick a song pack">
          {loadError && <p className="hint">{loadError}</p>}
          <div className="pack-grid">
            {packs?.map((summary) => (
              <button
                key={summary.id}
                className={cx('pack-card', summary.id === state.packId && 'is-selected')}
                disabled={Boolean(summary.error)}
                onClick={() => command({ type: 'loadPack', packId: summary.id })}
              >
                <span className="pack-card-title">{summary.title}</span>
                <span className="pack-card-meta">{describePack(summary)}</span>
              </button>
            ))}
            <a className="pack-card pack-card-new" href="/editor" target="guess-melody-editor">
              <span className="pack-card-title">+ Build a pack</span>
              <span className="pack-card-meta">Opens the editor</span>
            </a>
          </div>
          {state.pack && <PackWarnings pack={state.pack} />}
        </SetupStep>

        <SetupStep number={3} done={Boolean(state.pack) && rounds.length > 0} title="Plan the rounds">
          {state.pack ? (
            <RoundPlanner state={state} pack={state.pack} rounds={rounds} command={command} />
          ) : (
            <p className="hint">Pick a pack first.</p>
          )}
        </SetupStep>

        <SetupStep number={4} done={screenOpen} title="Open the audience screen">
          <p className="hint">
            {screenOpen
              ? 'The screen is open. Drag that window to the TV and make it full screen there (⌃⌘F on a Mac).'
              : 'It opens in a separate window — that is what the players watch on the TV.'}
          </p>
          {!screenOpen && (
            <button className="btn" onClick={openScreenWindow}>
              Open the audience screen
            </button>
          )}
        </SetupStep>

        <SetupStep number={5} done={soundOn} title="Turn on the sound">
          <p className="hint">
            {soundOn
              ? 'Sound is on.'
              : 'In the screen window, click “Start the show” once — browsers only allow sound after a click.'}
          </p>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={state.lobbyMusic}
              onChange={(event) => command({ type: 'setLobbyMusic', enabled: event.target.checked })}
            />
            <span>
              Background music on the screen until the game starts
              <small className="hint">15-second excerpts that crossfade; songs from the chosen pack are skipped.</small>
            </span>
          </label>
        </SetupStep>
      </ol>

      <div className="setup-actions">
        <button className="btn btn-primary btn-big" disabled={!canStart} onClick={() => command({ type: 'startGame' })}>
          Start the game
        </button>
        {!canStart && <span className="hint">Needs players and a pack.</span>}
      </div>
    </section>
  )
}

function SetupStep({ number, done, title, children }: { number: number; done: boolean; title: string; children: ReactNode }) {
  return (
    <li className={cx('setup-step', done && 'is-done')}>
      <span className="setup-step-mark" aria-label={done ? 'Done' : `Step ${number}`}>
        {done ? '✓' : number}
      </span>
      <div className="setup-step-body">
        <b className="setup-step-title">{title}</b>
        {children}
      </div>
    </li>
  )
}

function RoundPlanner({
  state,
  pack,
  rounds,
  command,
}: {
  state: GameState
  pack: Pack
  rounds: number[][]
  command: SendCommand
}) {
  const size = themesPerRound(state)
  const followsPlayers = state.roundSetup.themesPerRound === null
  const leftOut = themeOrder(pack, state.roundSetup).filter((index) => state.roundSetup.excluded.includes(index))
  const lastRound = rounds.at(-1)
  const uneven = rounds.length > 1 && lastRound !== undefined && lastRound.length < size
  const themeName = (index: number) => pack.themes[index]?.name || 'Untitled'

  return (
    <div className="round-planner">
      <div className="round-planner-controls">
        <span>Themes per round</span>
        <span className="stepper">
          <button
            className="btn btn-small"
            aria-label="Fewer themes per round"
            disabled={size <= 1}
            onClick={() => command({ type: 'setThemesPerRound', count: Math.min(size, pack.themes.length) - 1 })}
          >
            −
          </button>
          <b>{size}</b>
          <button
            className="btn btn-small"
            aria-label="More themes per round"
            disabled={size >= pack.themes.length}
            onClick={() => command({ type: 'setThemesPerRound', count: size + 1 })}
          >
            +
          </button>
        </span>
        {followsPlayers ? (
          <span className="hint">one per player</span>
        ) : (
          <button className="btn btn-ghost btn-small" onClick={() => command({ type: 'setThemesPerRound', count: null })}>
            One per player ({Math.max(1, state.players.length)})
          </button>
        )}
        <span className="round-planner-spacer" />
        <button className="btn btn-small" onClick={() => command({ type: 'shuffleThemes' })}>
          Shuffle
        </button>
        <button className="btn btn-ghost btn-small" onClick={() => command({ type: 'resetThemeOrder' })}>
          Reset
        </button>
      </div>

      <ol className="round-plan">
        {rounds.map((themes, index) => (
          <li key={index} className="round-plan-row">
            <span className="round-plan-name">{roundName(index)}</span>
            <span className="round-plan-themes">
              {themes.map((theme) => (
                <button key={theme} className="theme-chip" title="Leave this theme out" onClick={() => command({ type: 'toggleTheme', theme })}>
                  {themeName(theme)}
                </button>
              ))}
            </span>
          </li>
        ))}
        {leftOut.length > 0 && (
          <li className="round-plan-row is-left-out">
            <span className="round-plan-name">Left out</span>
            <span className="round-plan-themes">
              {leftOut.map((theme) => (
                <button key={theme} className="theme-chip" title="Bring this theme back" onClick={() => command({ type: 'toggleTheme', theme })}>
                  + {themeName(theme)}
                </button>
              ))}
            </span>
          </li>
        )}
      </ol>

      {rounds.length === 0 && <p className="hint">Every theme is left out — bring some back.</p>}
      {uneven && <p className="hint">The last round is shorter. Leave out a theme or change the round size to even it out.</p>}
      <p className="hint">Click a theme to leave it out of this game or bring it back.</p>
    </div>
  )
}

function PackWarnings({ pack }: { pack: Pack }) {
  const songs = pack.themes.flatMap((theme) => theme.songs)
  const withoutLink = songs.filter((song) => !song.youtube).length
  const withoutAnswer = songs.filter((song) => !song.answer && !song.title).length
  if (withoutLink === 0 && withoutAnswer === 0) return null
  return (
    <ul className="checklist">
      {withoutLink > 0 && <li className="is-warn">{plural(withoutLink, 'song')} without a YouTube link</li>}
      {withoutAnswer > 0 && <li className="is-warn">{plural(withoutAnswer, 'song')} without an answer</li>}
    </ul>
  )
}
