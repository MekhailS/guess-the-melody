import type { VideoInfo } from '../shared/types.ts'

const cache = new Map<string, VideoInfo>()

export async function fetchVideoInfo(videoId: string): Promise<VideoInfo> {
  if (!/^[\w-]{11}$/.test(videoId)) return { status: 'not-found' }
  const cached = cache.get(videoId)
  if (cached) return cached

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`
  let response: Response
  try {
    response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl)}`, {
      signal: AbortSignal.timeout(6000),
    })
  } catch {
    return { status: 'unknown' }
  }

  let info: VideoInfo
  if (response.ok) {
    const body = (await response.json()) as { title?: string; author_name?: string }
    info = { status: 'ok', title: body.title ?? '', author: body.author_name ?? '' }
  } else if (response.status === 401 || response.status === 403) {
    info = { status: 'not-embeddable' }
  } else if (response.status === 400 || response.status === 404) {
    info = { status: 'not-found' }
  } else {
    return { status: 'unknown' }
  }
  cache.set(videoId, info)
  return info
}
