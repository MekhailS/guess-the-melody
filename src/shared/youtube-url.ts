const VIDEO_ID = /^[\w-]{11}$/

export function parseVideoId(input: string | null | undefined): string | null {
  const value = input?.trim()
  if (!value) return null
  if (VIDEO_ID.test(value)) return value
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  if (host === 'youtu.be') return matchVideoId(url.pathname.split('/')[1])
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null
  const fromQuery = url.searchParams.get('v')
  if (fromQuery) return matchVideoId(fromQuery)
  return matchVideoId(/^\/(?:embed|shorts|live|v)\/([^/?]+)/.exec(url.pathname)?.[1])
}

export function parseStartFromUrl(input: string): number | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  const raw = url.searchParams.get('t') ?? url.searchParams.get('start')
  if (!raw) return null
  if (/^\d+$/.test(raw)) return Number(raw)
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(raw)
  if (!match) return null
  const [, hours, minutes, seconds] = match
  return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0)
}

function matchVideoId(candidate: string | undefined): string | null {
  return candidate && VIDEO_ID.test(candidate) ? candidate : null
}
