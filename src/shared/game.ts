import type {
  CellRef,
  GameCommand,
  GameState,
  MediaIntent,
  Pack,
  Player,
  RoundSetup,
  ScoreEvent,
  Song,
  Theme,
} from './types.ts'
import { parseVideoId } from './youtube-url.ts'

export const PLAYER_COLORS = [
  '#38d4ff',
  '#ff5ca8',
  '#a3ff5c',
  '#ff9b2f',
  '#b98cff',
  '#2ff0c2',
  '#ff6b5b',
  '#f2f0ff',
]

export function createInitialState(): GameState {
  return {
    packId: null,
    pack: null,
    players: [],
    roundSetup: { themesPerRound: null, order: [], excluded: [] },
    rounds: [],
    round: 0,
    played: [],
    chooserId: null,
    phase: { kind: 'setup' },
    log: [],
    media: { videoId: null, end: null, playing: false, seekSeq: 0, seekTo: 0, volume: 100 },
    lobbyMusic: true,
  }
}

export function cellKey(cell: CellRef): string {
  return `${cell.theme}.${cell.song}`
}

export function themeAt(pack: Pack | null, cell: CellRef): Theme | null {
  return pack?.themes[cell.theme] ?? null
}

export function themeOrder(pack: Pack, setup: RoundSetup): number[] {
  const count = pack.themes.length
  const known = setup.order.filter((index) => index < count)
  const added = Array.from({ length: count }, (_, index) => index).filter((index) => !known.includes(index))
  return [...known, ...added]
}

export function themesPerRound(state: GameState): number {
  return state.roundSetup.themesPerRound ?? Math.max(1, state.players.length)
}

export function planRounds(state: GameState): number[][] {
  if (!state.pack) return []
  const included = themeOrder(state.pack, state.roundSetup).filter((index) => !state.roundSetup.excluded.includes(index))
  const size = themesPerRound(state)
  const rounds: number[][] = []
  for (let start = 0; start < included.length; start += size) rounds.push(included.slice(start, start + size))
  return rounds
}

export function roundThemes(state: GameState, pack: Pack, round = state.round): { index: number; theme: Theme }[] {
  return (state.rounds[round] ?? []).flatMap((index) => {
    const theme = pack.themes[index]
    return theme ? [{ index, theme }] : []
  })
}

export function roundName(index: number): string {
  return `Round ${index + 1}`
}

export function songAt(pack: Pack | null, cell: CellRef): Song | null {
  return themeAt(pack, cell)?.songs[cell.song] ?? null
}

export function clipVideoId(song: Song): string | null {
  return parseVideoId(song.youtube)
}

export function revealVideoId(song: Song): string | null {
  return parseVideoId(song.revealYoutube) ?? parseVideoId(song.youtube)
}

export function scoresByPlayer(state: GameState): Map<string, number> {
  const scores = new Map(state.players.map((player) => [player.id, 0]))
  for (const event of state.log) {
    if (!event.undone) scores.set(event.playerId, (scores.get(event.playerId) ?? 0) + event.delta)
  }
  return scores
}

export function standings(state: GameState): { player: Player; score: number; place: number }[] {
  const scores = scoresByPlayer(state)
  const rows = state.players
    .map((player) => ({ player, score: scores.get(player.id) ?? 0 }))
    .sort((a, b) => b.score - a.score)
  return rows.map((row) => ({ ...row, place: 1 + rows.filter((other) => other.score > row.score).length }))
}

export function correctPlayerIds(log: ScoreEvent[], key: string): string[] {
  const ids: string[] = []
  for (const event of log) {
    if (event.cell === key && event.kind === 'correct' && !event.undone && !ids.includes(event.playerId)) {
      ids.push(event.playerId)
    }
  }
  return ids
}

export function cellWinnerId(log: ScoreEvent[], key: string): string | null {
  return correctPlayerIds(log, key)[0] ?? null
}

export function wrongPlayerIds(log: ScoreEvent[], key: string): Set<string> {
  return new Set(
    log.filter((event) => event.cell === key && event.kind === 'wrong' && !event.undone).map((event) => event.playerId),
  )
}

export function isRoundComplete(state: GameState): boolean {
  const themeIndexes = state.rounds[state.round]
  if (!state.pack || !themeIndexes?.length) return false
  return themeIndexes.every((theme) =>
    (state.pack!.themes[theme]?.songs ?? []).every((_, song) => state.played.includes(cellKey({ theme, song }))),
  )
}

function nextPlayerAfter(players: Player[], playerId: string | null): string | null {
  if (players.length === 0) return null
  const index = players.findIndex((player) => player.id === playerId)
  return players[(index + 1) % players.length]!.id
}

function newId(): string {
  return crypto.randomUUID().slice(0, 8)
}

function pausedMedia(state: GameState): MediaIntent {
  return { ...state.media, playing: false }
}

function cueMedia(
  state: GameState,
  source: { videoId: string | null; seekTo: number; end: number | null; playing: boolean },
): MediaIntent {
  return { ...state.media, ...source, seekSeq: state.media.seekSeq + 1 }
}

function resetProgress(state: GameState): GameState {
  return {
    ...state,
    rounds: [],
    round: 0,
    played: [],
    chooserId: null,
    log: [],
    phase: { kind: 'setup' },
    media: pausedMedia(state),
  }
}

function hasPlayer(state: GameState, playerId: string): boolean {
  return state.players.some((player) => player.id === playerId)
}

export function reduceGame(state: GameState, command: GameCommand): GameState {
  const phase = state.phase
  switch (command.type) {
    case 'packLoaded':
      if (command.packId === state.packId) return { ...state, pack: command.pack }
      return {
        ...resetProgress(state),
        packId: command.packId,
        pack: command.pack,
        roundSetup: { themesPerRound: null, order: [], excluded: [] },
      }

    case 'addPlayer': {
      const name = command.name.trim()
      if (!name) return state
      const usedColors = new Set(state.players.map((player) => player.color))
      const color =
        PLAYER_COLORS.find((candidate) => !usedColors.has(candidate)) ??
        PLAYER_COLORS[state.players.length % PLAYER_COLORS.length]!
      return { ...state, players: [...state.players, { id: newId(), name, color }] }
    }

    case 'renamePlayer': {
      const name = command.name.trim()
      if (!name) return state
      return {
        ...state,
        players: state.players.map((player) => (player.id === command.playerId ? { ...player, name } : player)),
      }
    }

    case 'removePlayer': {
      const players = state.players.filter((player) => player.id !== command.playerId)
      return {
        ...state,
        players,
        log: state.log.filter((event) => event.playerId !== command.playerId),
        chooserId: state.chooserId === command.playerId ? (players[0]?.id ?? null) : state.chooserId,
        phase: phase.kind === 'song' && phase.answeringId === command.playerId ? { ...phase, answeringId: null } : phase,
      }
    }

    case 'movePlayer': {
      const from = state.players.findIndex((player) => player.id === command.playerId)
      const to = from + command.offset
      if (from < 0 || to < 0 || to >= state.players.length) return state
      const players = [...state.players]
      ;[players[from], players[to]] = [players[to]!, players[from]!]
      return { ...state, players }
    }

    case 'setThemesPerRound': {
      const themeCount = state.pack?.themes.length ?? 0
      if (command.count !== null && (!Number.isInteger(command.count) || command.count < 1 || command.count > themeCount)) {
        return state
      }
      return { ...state, roundSetup: { ...state.roundSetup, themesPerRound: command.count } }
    }

    case 'toggleTheme': {
      if (!state.pack?.themes[command.theme]) return state
      const { excluded } = state.roundSetup
      return {
        ...state,
        roundSetup: {
          ...state.roundSetup,
          excluded: excluded.includes(command.theme)
            ? excluded.filter((index) => index !== command.theme)
            : [...excluded, command.theme],
        },
      }
    }

    case 'shuffleThemes': {
      if (!state.pack) return state
      const order = themeOrder(state.pack, state.roundSetup)
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[order[i], order[j]] = [order[j]!, order[i]!]
      }
      return { ...state, roundSetup: { ...state.roundSetup, order } }
    }

    case 'resetThemeOrder':
      return { ...state, roundSetup: { ...state.roundSetup, order: [], excluded: [] } }

    case 'startGame': {
      const rounds = planRounds(state)
      if (rounds.length === 0 || state.players.length === 0) return state
      return {
        ...state,
        rounds,
        round: 0,
        phase: { kind: 'roundIntro' },
        chooserId: state.chooserId ?? state.players[0]?.id ?? null,
        media: pausedMedia(state),
      }
    }

    case 'startRound':
      if (!state.rounds[command.round]) return state
      return {
        ...state,
        round: command.round,
        phase: { kind: 'roundIntro' },
        chooserId: state.chooserId ?? state.players[0]?.id ?? null,
        media: pausedMedia(state),
      }

    case 'showBoard':
      if (!state.pack) return state
      return { ...state, phase: { kind: 'board' }, media: pausedMedia(state) }

    case 'openCell': {
      const song = songAt(state.pack, command.cell)
      if (!song) return state
      return {
        ...state,
        phase: { kind: 'song', cell: command.cell, stage: 'intro', answeringId: null },
        media: cueMedia(state, { videoId: clipVideoId(song), seekTo: song.clipStart, end: song.clipEnd, playing: false }),
      }
    }

    case 'returnCell':
      if (phase.kind !== 'song') return state
      return { ...state, phase: { kind: 'board' }, media: pausedMedia(state) }

    case 'togglePlay':
      if (phase.kind !== 'song') return state
      if (phase.stage === 'intro') {
        return { ...state, phase: { ...phase, stage: 'guessing' }, media: { ...state.media, playing: true } }
      }
      return { ...state, media: { ...state.media, playing: !state.media.playing } }

    case 'restartMedia': {
      if (phase.kind !== 'song') return state
      const song = songAt(state.pack, phase.cell)
      if (!song) return state
      if (phase.stage === 'reveal') {
        return {
          ...state,
          media: cueMedia(state, { videoId: revealVideoId(song), seekTo: song.revealStart, end: null, playing: true }),
        }
      }
      return {
        ...state,
        phase: { ...phase, stage: 'guessing', answeringId: null },
        media: cueMedia(state, { videoId: clipVideoId(song), seekTo: song.clipStart, end: song.clipEnd, playing: true }),
      }
    }

    case 'seek':
      if (!Number.isFinite(command.to)) return state
      return {
        ...state,
        media: { ...state.media, seekTo: Math.max(0, command.to), seekSeq: state.media.seekSeq + 1 },
      }

    case 'setVolume':
      return { ...state, media: { ...state.media, volume: Math.min(100, Math.max(0, Math.round(command.volume))) } }

    case 'clipEnded':
      if (phase.kind !== 'song' || phase.stage !== 'guessing') return state
      return { ...state, media: pausedMedia(state) }

    case 'selectAnswering':
      if (phase.kind !== 'song') return state
      if (command.playerId !== null && !hasPlayer(state, command.playerId)) return state
      return {
        ...state,
        phase: { ...phase, answeringId: command.playerId },
        media: command.playerId ? pausedMedia(state) : state.media,
      }

    case 'judge': {
      if (phase.kind !== 'song' || !hasPlayer(state, command.playerId)) return state
      const song = songAt(state.pack, phase.cell)
      const theme = themeAt(state.pack, phase.cell)
      if (!song || !theme) return state
      const event: ScoreEvent = {
        id: newId(),
        playerId: command.playerId,
        delta: command.correct ? song.points : -song.points,
        kind: command.correct ? 'correct' : 'wrong',
        cell: cellKey(phase.cell),
        label: `${theme.name} · ${song.points}`,
        undone: false,
      }
      return { ...state, log: [...state.log, event], phase: { ...phase, answeringId: null } }
    }

    case 'adjustScore': {
      if (!Number.isFinite(command.delta) || command.delta === 0 || !hasPlayer(state, command.playerId)) return state
      const event: ScoreEvent = {
        id: newId(),
        playerId: command.playerId,
        delta: Math.round(command.delta),
        kind: 'manual',
        cell: null,
        label: 'manual adjustment',
        undone: false,
      }
      return { ...state, log: [...state.log, event] }
    }

    case 'toggleScoreEvent':
      return {
        ...state,
        log: state.log.map((event) => (event.id === command.eventId ? { ...event, undone: !event.undone } : event)),
      }

    case 'undoLastScoreEvent': {
      const index = state.log.findLastIndex((event) => !event.undone)
      if (index < 0) return state
      return { ...state, log: state.log.map((event, i) => (i === index ? { ...event, undone: true } : event)) }
    }

    case 'reveal': {
      if (phase.kind !== 'song' || phase.stage === 'reveal') return state
      const song = songAt(state.pack, phase.cell)
      if (!song) return state
      const key = cellKey(phase.cell)
      return {
        ...state,
        played: state.played.includes(key) ? state.played : [...state.played, key],
        phase: { ...phase, stage: 'reveal', answeringId: null },
        media: cueMedia(state, { videoId: revealVideoId(song), seekTo: song.revealStart, end: null, playing: true }),
      }
    }

    case 'backToBoard': {
      if (phase.kind !== 'song') return state
      const chooserId =
        phase.stage === 'reveal'
          ? (cellWinnerId(state.log, cellKey(phase.cell)) ?? nextPlayerAfter(state.players, state.chooserId))
          : state.chooserId
      return { ...state, chooserId, phase: { kind: 'board' }, media: pausedMedia(state) }
    }

    case 'setChooser':
      if (!hasPlayer(state, command.playerId)) return state
      return { ...state, chooserId: command.playerId }

    case 'showFinal':
      if (!state.pack) return state
      return { ...state, phase: { kind: 'final' }, media: pausedMedia(state) }

    case 'newGame':
      return resetProgress(state)

    case 'setLobbyMusic':
      return { ...state, lobbyMusic: command.enabled }
  }
}
