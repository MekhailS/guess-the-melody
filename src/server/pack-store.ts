import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parse, stringify } from 'yaml'
import { createPack as createEmptyPack } from '../shared/pack-defaults.ts'
import type { Pack, PackSummary } from '../shared/types.ts'
import { packFromDocument, packToDocument } from './pack-document.ts'

const PACK_ID = /^[a-z0-9][a-z0-9-]*$/

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k',
  л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

export function httpError(statusCode: number, message: string): Error {
  return Object.assign(new Error(message), { statusCode })
}

function packFile(dir: string, id: string): string {
  if (!PACK_ID.test(id)) throw httpError(400, 'Invalid pack id')
  return path.join(dir, `${id}.yaml`)
}

function slugify(title: string): string {
  return [...title.toLowerCase()]
    .map((char) => CYRILLIC_TO_LATIN[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export async function readPack(dir: string, id: string): Promise<Pack> {
  let source: string
  try {
    source = await readFile(packFile(dir, id), 'utf8')
  } catch {
    throw httpError(404, `Pack “${id}” not found`)
  }
  return packFromDocument(parse(source))
}

export async function writePack(dir: string, id: string, raw: unknown): Promise<void> {
  const file = packFile(dir, id)
  await mkdir(dir, { recursive: true })
  await writeFile(`${file}.tmp`, stringify(packToDocument(packFromDocument(raw)), { lineWidth: 0 }))
  await rename(`${file}.tmp`, file)
}

export async function createPack(dir: string, title: string): Promise<string> {
  const base = slugify(title) || 'pack'
  let id = base
  for (let suffix = 2; existsSync(packFile(dir, id)); suffix++) id = `${base}-${suffix}`
  await writePack(dir, id, createEmptyPack(title.trim() || 'New pack'))
  return id
}

export async function deletePack(dir: string, id: string): Promise<void> {
  await rm(packFile(dir, id), { force: true })
}

export async function listPacks(dir: string): Promise<PackSummary[]> {
  await mkdir(dir, { recursive: true })
  const ids = (await readdir(dir)).filter((file) => file.endsWith('.yaml')).map((file) => file.slice(0, -'.yaml'.length))
  const summaries = await Promise.all(
    ids.filter((id) => PACK_ID.test(id)).map(async (id): Promise<PackSummary> => {
      try {
        const pack = await readPack(dir, id)
        return {
          id,
          title: pack.title,
          themeCount: pack.themes.length,
          songCount: pack.themes.reduce((total, theme) => total + theme.songs.length, 0),
          error: null,
        }
      } catch (error) {
        return { id, title: id, themeCount: 0, songCount: 0, error: error instanceof Error ? error.message : String(error) }
      }
    }),
  )
  return summaries.sort((a, b) => a.title.localeCompare(b.title))
}
