import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cx } from './ui.ts'

type Point = { x: number; y: number }

function bulbPositions(width: number, height: number, em: number): Point[] {
  const inset = 0.55 * em
  const innerWidth = width - inset * 2
  const innerHeight = height - inset * 2
  const perimeter = 2 * (innerWidth + innerHeight)
  if (perimeter <= 0) return []
  const count = Math.max(8, Math.round(perimeter / (1.3 * em)))
  return Array.from({ length: count }, (_, index) => {
    let distance = (index * perimeter) / count
    if (distance < innerWidth) return { x: inset + distance, y: inset }
    distance -= innerWidth
    if (distance < innerHeight) return { x: inset + innerWidth, y: inset + distance }
    distance -= innerHeight
    if (distance < innerWidth) return { x: inset + innerWidth - distance, y: inset + innerHeight }
    distance -= innerWidth
    return { x: inset, y: inset + innerHeight - distance }
  })
}

export function MarqueeFrame({
  chasing = false,
  twinkling = false,
  className,
  children,
}: {
  chasing?: boolean
  twinkling?: boolean
  className?: string
  children: ReactNode
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [bulbs, setBulbs] = useState<Point[]>([])

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const observer = new ResizeObserver(() => {
      const em = parseFloat(getComputedStyle(frame).fontSize)
      setBulbs(bulbPositions(frame.offsetWidth, frame.offsetHeight, em))
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frameRef} className={cx('marquee', chasing && 'is-chasing', twinkling && 'is-twinkling', className)}>
      <div className="marquee-bulbs" aria-hidden>
        {bulbs.map((bulb, index) => (
          <i key={index} className="marquee-bulb" style={bulbStyle(bulb, index)} />
        ))}
      </div>
      <div className="marquee-content">{children}</div>
    </div>
  )
}

// Golden-ratio spacing gives every bulb its own twinkle rhythm without visible patterns.
function bulbStyle(bulb: Point, index: number): CSSProperties {
  return {
    left: bulb.x,
    top: bulb.y,
    '--twinkle-delay': `${-((index * 0.618) % 1) * 5}s`,
    '--twinkle-duration': `${2.6 + ((index * 0.371) % 1) * 2.8}s`,
  } as CSSProperties
}
