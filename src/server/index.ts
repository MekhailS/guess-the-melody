import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fastifyStatic from '@fastify/static'
import fastifyWebsocket from '@fastify/websocket'
import Fastify from 'fastify'
import type { WebSocket } from 'ws'
import { reduceGame } from '../shared/game.ts'
import type {
  ClientMessage,
  GameCommand,
  GameState,
  HostCommand,
  ScreenTelemetry,
  ServerMessage,
} from '../shared/types.ts'
import { createGameSaver, loadGameState } from './game-store.ts'
import { createPack, deletePack, listPacks, readPack, writePack } from './pack-store.ts'
import { findHypeMoments } from './hype-moments.ts'
import { readLobbyTracks } from './lobby-music.ts'
import { fetchVideoInfo } from './video-info.ts'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const dataDir = process.env.DATA_DIR ?? path.join(projectRoot, 'data')
const packsDir = path.join(dataDir, 'packs')
const gameFile = path.join(dataDir, 'game.json')
const lobbyFile = path.join(dataDir, 'lobby.yaml')
const distDir = path.join(projectRoot, 'dist')
const port = Number(process.env.PORT ?? 4747)

// `preview` is the muted copy of the screen shown in the host console; it never plays media.
type Client = { socket: WebSocket; role: 'host' | 'screen' | 'preview' }

const clients = new Set<Client>()
const gameSaver = createGameSaver(gameFile)
let state: GameState = await loadGameState(gameFile)
let telemetry: ScreenTelemetry | null = null

function send(client: Client, message: ServerMessage) {
  if (client.socket.readyState === client.socket.OPEN) client.socket.send(JSON.stringify(message))
}

function broadcast(message: ServerMessage, role?: Client['role']) {
  for (const client of clients) if (!role || client.role === role) send(client, message)
}

function broadcastPresence() {
  const roles = [...clients].map((client) => client.role)
  broadcast({
    type: 'presence',
    screens: roles.filter((role) => role === 'screen').length,
    hosts: roles.filter((role) => role === 'host').length,
  })
}

function applyCommand(command: GameCommand) {
  const next = reduceGame(state, command)
  if (next === state) return
  state = next
  gameSaver.save(state)
  broadcast({ type: 'state', state })
}

async function handleHostCommand(command: HostCommand) {
  if (command.type === 'loadPack') {
    applyCommand({ type: 'packLoaded', packId: command.packId, pack: await readPack(packsDir, command.packId) })
    return
  }
  applyCommand(command)
}

// Loading a pack is async; queue everything so commands sent back-to-back apply in order.
let commandQueue: Promise<void> = Promise.resolve()
function enqueue(task: () => Promise<void> | void, onError: (error: unknown) => void) {
  commandQueue = commandQueue.then(task).catch(onError)
}

const app = Fastify({ logger: { level: 'warn' } })
await app.register(fastifyWebsocket)

app.get('/ws', { websocket: true }, (socket, request) => {
  const { role } = request.query as { role?: string }
  const client: Client = { socket, role: role === 'screen' || role === 'preview' ? role : 'host' }
  clients.add(client)

  socket.on('message', (raw) => {
    let message: ClientMessage
    try {
      message = JSON.parse(raw.toString()) as ClientMessage
    } catch {
      return
    }
    const reportError = (error: unknown) =>
      send(client, { type: 'error', message: error instanceof Error ? error.message : String(error) })
    if (message.type === 'command') {
      const command = message.command
      enqueue(() => handleHostCommand(command), reportError)
    } else if (client.role === 'screen' && message.type === 'telemetry') {
      telemetry = message.telemetry
      broadcast({ type: 'telemetry', telemetry }, 'host')
    } else if (client.role === 'screen' && message.type === 'clipEnded') {
      enqueue(() => applyCommand({ type: 'clipEnded' }), reportError)
    }
  })

  socket.on('close', () => {
    clients.delete(client)
    if (client.role === 'screen' && ![...clients].some((other) => other.role === 'screen')) {
      telemetry = null
      broadcast({ type: 'telemetry', telemetry }, 'host')
    }
    broadcastPresence()
  })

  send(client, { type: 'state', state })
  send(client, { type: 'telemetry', telemetry })
  broadcastPresence()
})

app.get('/api/lobby-music', async () => ({ tracks: await readLobbyTracks(lobbyFile) }))

app.get('/api/packs', () => listPacks(packsDir))

app.post<{ Body: { title?: string } | undefined }>('/api/packs', async (request) => ({
  id: await createPack(packsDir, request.body?.title ?? 'New pack'),
}))

app.get<{ Params: { id: string } }>('/api/packs/:id', (request) => readPack(packsDir, request.params.id))

app.put<{ Params: { id: string } }>('/api/packs/:id', async (request) => {
  await writePack(packsDir, request.params.id, request.body)
  return { ok: true }
})

app.delete<{ Params: { id: string } }>('/api/packs/:id', async (request) => {
  await deletePack(packsDir, request.params.id)
  return { ok: true }
})

app.get<{ Params: { videoId: string } }>('/api/video-info/:videoId', (request) =>
  fetchVideoInfo(request.params.videoId),
)

app.get<{ Params: { videoId: string } }>('/api/hype-moments/:videoId', (request) =>
  findHypeMoments(request.params.videoId),
)

if (existsSync(distDir)) {
  await app.register(fastifyStatic, { root: distDir })
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) return reply.code(404).send({ error: 'Not found' })
    return reply.sendFile('index.html')
  })
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await gameSaver.flush()
    await app.close()
    process.exit(0)
  })
}

await app.listen({ host: '0.0.0.0', port })
console.log(`Guess the Melody: http://localhost:${port}  (host /host · screen /screen · editor /editor)`)
