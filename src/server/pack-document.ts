import { formatTime, parseTime } from '../shared/time.ts'
import type { Pack, Song, Theme } from '../shared/types.ts'

type PackDocument = Record<string, unknown>

function isRecord(value: unknown): value is PackDocument {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  return ''
}

function items(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

// Accepts both the snake_case YAML layout and the camelCase JSON the editor sends.
// Older packs grouped themes into `rounds`; those themes are flattened into the pool.
export function packFromDocument(raw: unknown): Pack {
  const doc = isRecord(raw) ? raw : {}
  const themes = Array.isArray(doc.themes)
    ? doc.themes
    : items(doc.rounds).flatMap((round) => (isRecord(round) ? items(round.themes) : []))
  return { title: text(doc.title) || 'Untitled', themes: themes.map(themeFromDocument) }
}

function themeFromDocument(raw: unknown): Theme {
  const doc = isRecord(raw) ? raw : {}
  return { name: text(doc.name), description: text(doc.description), songs: items(doc.songs).map(songFromDocument) }
}

function songFromDocument(raw: unknown, index: number): Song {
  const doc = isRecord(raw) ? raw : {}
  const points = Number(doc.points)
  const clipStart = parseTime(doc.clip_start ?? doc.clipStart) ?? 0
  const clipEnd = parseTime(doc.clip_end ?? doc.clipEnd)
  return {
    points: Number.isFinite(points) && points > 0 ? Math.round(points) : (index + 1) * 100,
    answer: text(doc.answer),
    title: text(doc.title),
    youtube: text(doc.youtube),
    clipStart,
    clipEnd: clipEnd !== null && clipEnd > clipStart ? clipEnd : null,
    revealStart: parseTime(doc.reveal_start ?? doc.revealStart) ?? 0,
    revealYoutube: text(doc.reveal_youtube ?? doc.revealYoutube) || null,
    note: text(doc.note),
  }
}

export function packToDocument(pack: Pack): PackDocument {
  return {
    title: pack.title,
    themes: pack.themes.map((theme) => ({
      name: theme.name,
      ...(theme.description ? { description: theme.description } : {}),
      songs: theme.songs.map(songToDocument),
    })),
  }
}

function songToDocument(song: Song): PackDocument {
  return {
    points: song.points,
    answer: song.answer,
    title: song.title,
    youtube: song.youtube,
    clip_start: formatTime(song.clipStart),
    ...(song.clipEnd !== null ? { clip_end: formatTime(song.clipEnd) } : {}),
    reveal_start: formatTime(song.revealStart),
    ...(song.revealYoutube ? { reveal_youtube: song.revealYoutube } : {}),
    ...(song.note ? { note: song.note } : {}),
  }
}
