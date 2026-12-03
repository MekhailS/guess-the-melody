// Prints the "Most replayed" peaks of YouTube videos and a suggested reveal_start for each:
// `npm run find-hype -- <video id or url> [...]`
import { findHypeMoments } from '../src/server/hype-moments.ts'
import { fetchVideoInfo } from '../src/server/video-info.ts'
import { formatTime } from '../src/shared/time.ts'
import { parseVideoId } from '../src/shared/youtube-url.ts'

const inputs = process.argv.slice(2)
if (inputs.length === 0) {
  console.log('Usage: npm run find-hype -- <video id or url> [...]')
  process.exitCode = 1
}

for (const input of inputs) {
  const videoId = parseVideoId(input)
  if (!videoId) {
    console.log(`${input}\tnot a YouTube link`)
    continue
  }
  const [info, hype] = await Promise.all([fetchVideoInfo(videoId), findHypeMoments(videoId)])
  const title = info.status === 'ok' ? info.title : `(${info.status})`
  if (hype.status === 'ok') {
    const peaks = hype.peaks.map((peak) => `${formatTime(peak.start)} (${peak.intensity})`).join(', ')
    console.log(`${videoId}\treveal_start: "${formatTime(hype.suggestedRevealStart)}"\tpeaks: ${peaks}\t${title}`)
  } else {
    console.log(`${videoId}\tno Most replayed data (${hype.status}) — pick the first chorus by ear\t${title}`)
  }
}
