// Validates song packs: `npm run check-packs [-- --online] [file.yaml ...]`.
// --online also asks YouTube whether every video exists and allows embedding.
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'yaml'
import { packFromDocument } from '../src/server/pack-document.ts'
import { fetchVideoInfo } from '../src/server/video-info.ts'
import { parseTime } from '../src/shared/time.ts'
import { parseVideoId } from '../src/shared/youtube-url.ts'

const args = process.argv.slice(2)
const online = args.includes('--online')
const packsDir = path.resolve(import.meta.dirname, '../data/packs')
const requested = args.filter((arg) => !arg.startsWith('--'))
const files = requested.length
  ? requested.map((file) => path.resolve(file))
  : (await readdir(packsDir)).filter((file) => file.endsWith('.yaml')).map((file) => path.join(packsDir, file))

type RawSong = Record<string, unknown>
const TIME_FIELDS = ['clip_start', 'clip_end', 'reveal_start'] as const

let failed = false
for (const file of files) {
  const issues: string[] = []
  let raw: unknown
  try {
    raw = parse(await readFile(file, 'utf8'))
  } catch (error) {
    issues.push(`not valid YAML: ${error instanceof Error ? error.message : String(error)}`)
  }
  const doc = (raw ?? {}) as { themes?: { songs?: RawSong[] }[] }
  if (raw !== undefined && !Array.isArray(doc.themes)) issues.push('top-level `themes:` list is missing')

  const pack = packFromDocument(raw)
  const videoUses = new Map<string, string[]>()
  pack.themes.forEach((theme, themeIndex) => {
    const where = `theme ${themeIndex + 1} “${theme.name || '?'}”`
    if (!theme.name) issues.push(`${where}: no name`)
    if (!theme.description) issues.push(`${where}: no description (the question shown on the TV)`)
    if (theme.songs.length === 0) issues.push(`${where}: no songs`)
    theme.songs.forEach((song, songIndex) => {
      const at = `${where}, ${song.points} “${song.title || song.answer || '?'}”`
      const rawSong = doc.themes?.[themeIndex]?.songs?.[songIndex] ?? {}
      if (!song.answer) issues.push(`${at}: no answer`)
      if (!song.title) issues.push(`${at}: no title (artist — song, shown at the reveal)`)
      for (const field of TIME_FIELDS) {
        if (rawSong[field] !== undefined && parseTime(rawSong[field]) === null) issues.push(`${at}: ${field} is not m:ss`)
      }
      for (const [field, link] of [['youtube', song.youtube], ['reveal_youtube', song.revealYoutube]] as const) {
        if (link === null || (field === 'reveal_youtube' && !link)) continue
        const videoId = parseVideoId(link)
        if (!videoId) {
          issues.push(`${at}: ${field} is not a YouTube link`)
          continue
        }
        videoUses.set(videoId, [...(videoUses.get(videoId) ?? []), at])
      }
    })
  })
  for (const [videoId, places] of videoUses) {
    if (places.length > 1) issues.push(`video ${videoId} is used more than once: ${places.join('; ')}`)
  }

  if (online) {
    for (const [videoId, places] of videoUses) {
      const info = await fetchVideoInfo(videoId)
      if (info.status === 'not-embeddable') issues.push(`${places[0]}: YouTube blocks embedding of ${videoId} — find another upload`)
      else if (info.status === 'not-found') issues.push(`${places[0]}: video ${videoId} does not exist or is private`)
      else if (info.status === 'unknown') issues.push(`${places[0]}: could not reach YouTube to check ${videoId}`)
    }
  }

  const name = path.relative(process.cwd(), file)
  const songs = pack.themes.reduce((total, theme) => total + theme.songs.length, 0)
  if (issues.length === 0) {
    console.log(`✓ ${name}: ${pack.themes.length} themes, ${songs} songs${online ? ', all videos embeddable' : ''}`)
  } else {
    failed = true
    console.log(`✗ ${name}: ${issues.length} problem(s)`)
    for (const issue of issues) console.log(`  - ${issue}`)
  }
}
process.exitCode = failed ? 1 : 0
