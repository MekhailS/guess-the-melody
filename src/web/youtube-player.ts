import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    YT?: typeof YT
    onYouTubeIframeAPIReady?: () => void
  }
}

export const PLAYER_STATE = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const

let apiPromise: Promise<typeof YT> | null = null

function loadYouTubeApi(): Promise<typeof YT> {
  apiPromise ??= new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT)
      return
    }
    const previousCallback = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.()
      resolve(window.YT!)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
  return apiPromise
}

type PlayerCallbacks = { onError?: (code: number) => void; onStateChange?: (state: number) => void }

export function useYouTubePlayer(controls: boolean, callbacks: PlayerCallbacks = {}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [player, setPlayer] = useState<YT.Player | null>(null)
  const callbacksRef = useRef(callbacks)
  useEffect(() => {
    callbacksRef.current = callbacks
  })

  useEffect(() => {
    let disposed = false
    let instance: YT.Player | null = null
    void loadYouTubeApi().then((api) => {
      const host = hostRef.current
      if (disposed || !host) return
      // YouTube replaces the target element with its iframe, so give it a node React does not own.
      const target = document.createElement('div')
      host.replaceChildren(target)
      instance = new api.Player(target, {
        width: '100%',
        height: '100%',
        playerVars: {
          controls: controls ? 1 : 0,
          disablekb: controls ? 0 : 1,
          fs: 0,
          iv_load_policy: 3,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (!disposed) setPlayer(instance)
          },
          onError: (event) => callbacksRef.current.onError?.(event.data),
          onStateChange: (event) => callbacksRef.current.onStateChange?.(event.data),
        },
      })
    })
    return () => {
      disposed = true
      instance?.destroy()
      setPlayer(null)
    }
  }, [controls])

  return { hostRef, player }
}

export function youtubeErrorText(code: number): string {
  switch (code) {
    case 2:
      return 'Invalid video link'
    case 5:
      return 'The player could not play this video'
    case 100:
      return 'Video was removed or made private'
    case 101:
    case 150:
      return 'The owner does not allow embedding — use a different link'
    default:
      return `YouTube error ${code}`
  }
}
