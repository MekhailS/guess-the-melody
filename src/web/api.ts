import type { HypeMoments, LobbyTrack, Pack, PackSummary, VideoInfo } from '../shared/types.ts'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null
    throw new Error(body?.message ?? `Request failed (${response.status})`)
  }
  return (await response.json()) as T
}

function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export const fetchPackSummaries = () => request<PackSummary[]>('/api/packs')

export const fetchPack = (id: string) => request<Pack>(`/api/packs/${id}`)

export const savePack = (id: string, pack: Pack) => request<{ ok: true }>(`/api/packs/${id}`, jsonBody('PUT', pack))

export const createPack = async (title: string) =>
  (await request<{ id: string }>('/api/packs', jsonBody('POST', { title }))).id

export const deletePack = (id: string) => request<{ ok: true }>(`/api/packs/${id}`, { method: 'DELETE' })

export const fetchVideoInfo = (videoId: string) => request<VideoInfo>(`/api/video-info/${videoId}`)


export const fetchHypeMoments = (videoId: string) => request<HypeMoments>(`/api/hype-moments/${videoId}`)

export const fetchLobbyTracks = async () => (await request<{ tracks: LobbyTrack[] }>('/api/lobby-music')).tracks
