import { readFile } from 'node:fs/promises'
import { parse } from 'yaml'
import { parseTime } from '../shared/time.ts'
import type { LobbyTrack } from '../shared/types.ts'
import { parseVideoId } from '../shared/youtube-url.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function readLobbyTracks(file: string): Promise<LobbyTrack[]> {
  let doc: unknown
  try {
    doc = parse(await readFile(file, 'utf8'))
  } catch {
    return []
  }
  const items = isRecord(doc) && Array.isArray(doc.tracks) ? doc.tracks : []
  return items.flatMap((item): LobbyTrack[] => {
    if (!isRecord(item)) return []
    const videoId = parseVideoId(typeof item.youtube === 'string' ? item.youtube : null)
    if (!videoId) return []
    return [{ videoId, title: typeof item.title === 'string' ? item.title : '', start: parseTime(item.start) }]
  })
}
