import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useAnimatedNumber(target: number, durationMs = 700): number {
  const [value, setValue] = useState(target)
  const currentRef = useRef(target)

  useEffect(() => {
    const from = currentRef.current
    if (from === target) return
    if (prefersReducedMotion()) {
      currentRef.current = target
      setValue(target)
      return
    }
    const startedAt = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs)
      const next = Math.round(from + (target - from) * (1 - (1 - progress) ** 3))
      currentRef.current = next
      setValue(next)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs])

  return value
}

export function useRecentDelta(score: number): { value: number; id: number } | null {
  const previousRef = useRef(score)
  const [delta, setDelta] = useState<{ value: number; id: number } | null>(null)

  useEffect(() => {
    const difference = score - previousRef.current
    previousRef.current = score
    if (difference === 0) return
    setDelta((current) => ({ value: difference, id: (current?.id ?? 0) + 1 }))
    const timer = window.setTimeout(() => setDelta(null), 2600)
    return () => window.clearTimeout(timer)
  }, [score])

  return delta
}
