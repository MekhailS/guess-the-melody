export type Song = {
  points: number
  answer: string
  title: string
  youtube: string
  clipStart: number
  clipEnd: number | null
  revealStart: number
  revealYoutube: string | null
  note: string
}

export type Theme = { name: string; description: string; songs: Song[] }
// A pack is a pool of themes; rounds are planned per game, once the number of players is known.
export type Pack = { title: string; themes: Theme[] }

export type PackSummary = {
  id: string
  title: string
  themeCount: number
  songCount: number
  error: string | null
}

// `theme` is an index into pack.themes.
export type CellRef = { theme: number; song: number }

export type RoundSetup = {
  themesPerRound: number | null
  order: number[]
  excluded: number[]
}

export type Player = { id: string; name: string; color: string }

export type ScoreEvent = {
  id: string
  playerId: string
  delta: number
  kind: 'correct' | 'wrong' | 'manual'
  cell: string | null
  label: string
  undone: boolean
}

export type SongStage = 'intro' | 'guessing' | 'reveal'

export type Phase =
  | { kind: 'setup' }
  | { kind: 'roundIntro' }
  | { kind: 'board' }
  | { kind: 'song'; cell: CellRef; stage: SongStage; answeringId: string | null }
  | { kind: 'final' }

export type MediaIntent = {
  videoId: string | null
  end: number | null
  playing: boolean
  seekSeq: number
  seekTo: number
  volume: number
}

export type GameState = {
  packId: string | null
  pack: Pack | null
  players: Player[]
  roundSetup: RoundSetup
  rounds: number[][]
  round: number
  played: string[]
  chooserId: string | null
  phase: Phase
  log: ScoreEvent[]
  media: MediaIntent
  lobbyMusic: boolean
}

export type GameCommand =
  | { type: 'packLoaded'; packId: string; pack: Pack }
  | { type: 'addPlayer'; name: string }
  | { type: 'renamePlayer'; playerId: string; name: string }
  | { type: 'removePlayer'; playerId: string }
  | { type: 'movePlayer'; playerId: string; offset: -1 | 1 }
  | { type: 'setThemesPerRound'; count: number | null }
  | { type: 'toggleTheme'; theme: number }
  | { type: 'shuffleThemes' }
  | { type: 'resetThemeOrder' }
  | { type: 'startGame' }
  | { type: 'startRound'; round: number }
  | { type: 'showBoard' }
  | { type: 'openCell'; cell: CellRef }
  | { type: 'returnCell' }
  | { type: 'togglePlay' }
  | { type: 'restartMedia' }
  | { type: 'seek'; to: number }
  | { type: 'setVolume'; volume: number }
  | { type: 'clipEnded' }
  | { type: 'selectAnswering'; playerId: string | null }
  | { type: 'judge'; playerId: string; correct: boolean }
  | { type: 'adjustScore'; playerId: string; delta: number }
  | { type: 'toggleScoreEvent'; eventId: string }
  | { type: 'undoLastScoreEvent' }
  | { type: 'reveal' }
  | { type: 'backToBoard' }
  | { type: 'setChooser'; playerId: string }
  | { type: 'showFinal' }
  | { type: 'newGame' }
  | { type: 'setLobbyMusic'; enabled: boolean }

export type HostCommand =
  | Exclude<GameCommand, { type: 'packLoaded' | 'clipEnded' }>
  | { type: 'loadPack'; packId: string }

export type ScreenTelemetry = {
  videoId: string | null
  time: number
  duration: number
  playerState: number
  error: number | null
  soundUnlocked: boolean
}

export type ClientMessage =
  | { type: 'command'; command: HostCommand }
  | { type: 'telemetry'; telemetry: ScreenTelemetry }
  | { type: 'clipEnded' }

export type ServerMessage =
  | { type: 'state'; state: GameState }
  | { type: 'telemetry'; telemetry: ScreenTelemetry | null }
  | { type: 'presence'; screens: number; hosts: number }
  | { type: 'error'; message: string }

export type LobbyTrack = { videoId: string; title: string; start: number | null }

export type HypeMoments =
  | { status: 'ok'; suggestedRevealStart: number; peaks: { start: number; intensity: number }[] }
  | { status: 'no-data' | 'unavailable' }

export type VideoInfo =
  | { status: 'ok'; title: string; author: string }
  | { status: 'not-embeddable' | 'not-found' | 'unknown' }
