import { useEffect, useRef, useState } from 'react'
import type { VideoInfo } from '../../shared/types.ts'
import { fetchVideoInfo } from '../api.ts'

export type VideoInfoState = VideoInfo | { status: 'loading' }

export function useVideoInfo(videoIds: string[]): Record<string, VideoInfoState> {
  const [infos, setInfos] = useState<Record<string, VideoInfoState>>({})
  const requested = useRef(new Set<string>())
  const idsKey = videoIds.join(',')

  useEffect(() => {
    for (const id of idsKey.split(',').filter(Boolean)) {
      if (requested.current.has(id)) continue
      requested.current.add(id)
      setInfos((current) => ({ ...current, [id]: { status: 'loading' } }))
      fetchVideoInfo(id).then(
        (info) => setInfos((current) => ({ ...current, [id]: info })),
        () => setInfos((current) => ({ ...current, [id]: { status: 'unknown' } })),
      )
    }
  }, [idsKey])

  return infos
}
