import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createInitialState } from '../shared/game.ts'
import type { GameState } from '../shared/types.ts'

export async function loadGameState(file: string): Promise<GameState> {
  const initial = createInitialState()
  try {
    const saved = JSON.parse(await readFile(file, 'utf8')) as Partial<GameState>
    // Saves from before packs became theme pools can't be resumed.
    if (saved.pack && !Array.isArray(saved.pack.themes)) return initial
    // Never resume playback after a restart: the screen needs a fresh go from the host.
    return { ...initial, ...saved, media: { ...initial.media, ...saved.media, playing: false } }
  } catch {
    return initial
  }
}

export function createGameSaver(file: string) {
  let pending: GameState | null = null
  let timer: NodeJS.Timeout | null = null
  let writing: Promise<void> = Promise.resolve()

  async function writePending() {
    if (!pending) return
    const snapshot = pending
    pending = null
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(`${file}.tmp`, JSON.stringify(snapshot, null, 2))
    await rename(`${file}.tmp`, file)
  }

  function enqueueWrite() {
    writing = writing.then(writePending).catch((error: unknown) => console.error('Failed to save the game', error))
    return writing
  }

  return {
    save(state: GameState) {
      pending = state
      timer ??= setTimeout(() => {
        timer = null
        void enqueueWrite()
      }, 250)
    },
    async flush() {
      if (timer) clearTimeout(timer)
      timer = null
      await enqueueWrite()
    },
  }
}
