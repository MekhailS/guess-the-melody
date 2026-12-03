import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { Player, ScoreEvent } from '../../shared/types.ts'
import { playerStyle } from '../ui.ts'

const EFFECT_MS = 1800
const CONFETTI_COLORS = ['#ffd23f', '#fff1c9', '#ff5ca8', '#38d4ff']

export type ScoreEffect = { id: string; kind: 'correct' | 'wrong'; playerId: string }

// Fires once per new correct/wrong judgement; undo and page reloads never replay one.
// `log` is null until the first state arrives; whatever is in the first state counts as already seen.
export function useScoreEffect(log: ScoreEvent[] | null): ScoreEffect | null {
  const seen = useRef<Set<string> | null>(null)
  const [effect, setEffect] = useState<ScoreEffect | null>(null)

  useEffect(() => {
    if (log === null) return
    if (seen.current === null) {
      seen.current = new Set(log.map((event) => event.id))
      return
    }
    const known = seen.current
    const fresh = log.filter((event) => !known.has(event.id))
    for (const event of fresh) known.add(event.id)
    const latest = fresh.filter((event) => !event.undone && event.kind !== 'manual').at(-1)
    if (latest && latest.kind !== 'manual') setEffect({ id: latest.id, kind: latest.kind, playerId: latest.playerId })
  }, [log])

  useEffect(() => {
    if (!effect) return
    const timer = window.setTimeout(() => setEffect(null), EFFECT_MS)
    return () => window.clearTimeout(timer)
  }, [effect])

  return effect
}

export function ScoreEffectOverlay({ effect, player }: { effect: ScoreEffect; player: Player | undefined }) {
  const style = player ? playerStyle(player.color) : undefined
  if (effect.kind === 'correct') {
    return (
      <div className="score-effect is-correct" style={style} aria-hidden>
        <div className="score-effect-glow" />
        <Confetti colors={player ? [...CONFETTI_COLORS, player.color] : CONFETTI_COLORS} />
        <div className="score-effect-stamp">
          <span className="score-effect-word gold-text">Correct!</span>
          {player && <span className="score-effect-name">{player.name}</span>}
        </div>
      </div>
    )
  }
  return (
    <div className="score-effect is-wrong" style={style} aria-hidden>
      <div className="score-effect-vignette" />
      <div className="score-effect-stamp">
        <span className="score-effect-cross">✕</span>
        {player && <span className="score-effect-name">{player.name}</span>}
      </div>
    </div>
  )
}

type Particle = { dx: number; dy: number; rotate: number; size: number; delay: number; color: string; round: boolean }

function makeParticles(count: number, colors: string[]): Particle[] {
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2
    const distance = 14 + Math.random() * 30
    return {
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance * 0.7 - 6,
      rotate: (Math.random() - 0.5) * 900,
      size: 0.5 + Math.random() * 0.7,
      delay: Math.random() * 0.12,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      round: Math.random() < 0.3,
    }
  })
}

export function Confetti({ colors = CONFETTI_COLORS, count = 56 }: { colors?: string[]; count?: number }) {
  // Generated once per burst so re-renders don't move pieces mid-flight.
  const [particles] = useState(() => makeParticles(count, colors))
  return (
    <div className="confetti" aria-hidden>
      {particles.map((particle, index) => (
        <i
          key={index}
          className={particle.round ? 'confetti-piece is-round' : 'confetti-piece'}
          style={
            {
              '--dx': `${particle.dx}em`,
              '--dy': `${particle.dy}em`,
              '--rotate': `${particle.rotate}deg`,
              '--size': `${particle.size}em`,
              '--delay': `${particle.delay}s`,
              '--color': particle.color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

// Slow-sweeping studio spotlights for the waiting screen.
export function StudioLights() {
  return (
    <div className="studio-lights" aria-hidden>
      <i className="studio-beam is-left" />
      <i className="studio-beam is-center" />
      <i className="studio-beam is-right" />
    </div>
  )
}
