// Fills in data/lobby.yaml: drops videos YouTube won't embed and sets each track's `start` to the
// "Most replayed" peak. `npm run prepare-lobby-music [-- --refresh]` (--refresh recomputes every start).
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parse, stringify } from 'yaml'
import { findHypeMoments } from '../src/server/hype-moments.ts'
import { fetchVideoInfo } from '../src/server/video-info.ts'
import { formatTime } from '../src/shared/time.ts'
import { parseVideoId } from '../src/shared/youtube-url.ts'

type RawTrack = { title?: string; youtube?: string; start?: string }

const refresh = process.argv.includes('--refresh')
const file = path.resolve(import.meta.dirname, '../data/lobby.yaml')
const source = await readFile(file, 'utf8')
const header = source.split('\n').filter((line) => line.startsWith('#')).join('\n')
const tracks = ((parse(source) as { tracks?: RawTrack[] } | null)?.tracks ?? []).filter(Boolean)

const kept: RawTrack[] = []
const dropped: string[] = []
let filled = 0
const BATCH = 6
for (let index = 0; index < tracks.length; index += BATCH) {
  const batch = tracks.slice(index, index + BATCH)
  const results = await Promise.all(
    batch.map(async (track) => {
      const videoId = parseVideoId(track.youtube)
      if (!videoId) return { track, problem: 'not a YouTube link' }
      const info = await fetchVideoInfo(videoId)
      if (info.status === 'not-embeddable') return { track, problem: 'embedding blocked' }
      if (info.status === 'not-found') return { track, problem: 'video not found' }
      if (track.start && !refresh) return { track }
      const hype = await findHypeMoments(videoId)
      if (hype.status !== 'ok') return { track }
      filled++
      return { track: { ...track, start: formatTime(hype.suggestedRevealStart) } }
    }),
  )
  for (const result of results) {
    if (result.problem) dropped.push(`${result.track.title ?? result.track.youtube}: ${result.problem}`)
    else kept.push(result.track)
  }
  process.stdout.write(`\r${Math.min(index + BATCH, tracks.length)}/${tracks.length} checked`)
}

await writeFile(file, `${header}\n${stringify({ tracks: kept }, { lineWidth: 0 })}`)
console.log(`\n${kept.length} tracks kept, ${filled} starts set from "Most replayed", ${dropped.length} dropped`)
for (const line of dropped) console.log(`  - ${line}`)
const withoutStart = kept.filter((track) => !track.start).length
if (withoutStart > 0) console.log(`${withoutStart} tracks have no "Most replayed" data and will start at 0:30`)
