import type { HypeMoments } from '../shared/types.ts'

type HeatMarker = { start: number; duration: number; intensity: number }

const cache = new Map<string, HypeMoments>()

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  // Skips the EU cookie-consent interstitial.
  Cookie: 'CONSENT=YES+cb; SOCS=CAI',
}

// YouTube's "Most replayed" graph; its peak is almost always the chorus or the drop.
export async function findHypeMoments(videoId: string): Promise<HypeMoments> {
  if (!/^[\w-]{11}$/.test(videoId)) return { status: 'unavailable' }
  const cached = cache.get(videoId)
  if (cached) return cached

  let html: string
  try {
    const response = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) return { status: 'unavailable' }
    html = await response.text()
  } catch {
    return { status: 'unavailable' }
  }

  const markers = extractHeatMarkers(html)
  const result: HypeMoments = markers.length > 0 ? pickPeaks(markers) : { status: 'no-data' }
  cache.set(videoId, result)
  return result
}

function extractHeatMarkers(html: string): HeatMarker[] {
  const anchor = html.indexOf('"markerType":"MARKER_TYPE_HEATMAP"')
  if (anchor < 0) return []
  const open = html.indexOf('[', anchor)
  const close = html.indexOf(']', open)
  if (open < 0 || close < 0) return []
  try {
    const raw = JSON.parse(html.slice(open, close + 1)) as {
      startMillis: string
      durationMillis: string
      intensityScoreNormalized: number
    }[]
    return raw.map((marker) => ({
      start: Number(marker.startMillis) / 1000,
      duration: Number(marker.durationMillis) / 1000,
      intensity: marker.intensityScoreNormalized,
    }))
  } catch {
    return []
  }
}

function pickPeaks(markers: HeatMarker[]): HypeMoments {
  const last = markers.at(-1)!
  // Everyone starts at 0:00, so the opening always spikes; it says nothing about the song.
  const skipUntil = Math.max(15, (last.start + last.duration) * 0.08)
  const smoothed = markers.map((marker, index) => {
    const window = markers.slice(Math.max(0, index - 1), index + 2)
    return { start: marker.start, intensity: window.reduce((sum, item) => sum + item.intensity, 0) / window.length }
  })
  const ranked = smoothed.filter((marker) => marker.start >= skipUntil).sort((a, b) => b.intensity - a.intensity)
  const peaks: { start: number; intensity: number }[] = []
  for (const candidate of ranked) {
    if (peaks.every((peak) => Math.abs(peak.start - candidate.start) >= 20)) peaks.push(candidate)
    if (peaks.length === 3) break
  }
  const best = peaks[0]
  if (!best) return { status: 'no-data' }
  return {
    status: 'ok',
    // Start a few seconds early so the reveal lands on the hook instead of cutting into it.
    suggestedRevealStart: Math.max(0, Math.round(best.start - 3)),
    peaks: peaks.map((peak) => ({ start: Math.round(peak.start), intensity: Math.round(peak.intensity * 100) / 100 })),
  }
}
