import type { CSSProperties } from 'react'

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

export function playerStyle(color: string): CSSProperties {
  return { '--player': color } as CSSProperties
}

// Russo One has no U+2212 minus sign, so negative numbers use an en dash.
export function formatScore(score: number): string {
  return score < 0 ? `–${Math.abs(score)}` : String(score)
}

export function formatDelta(delta: number): string {
  return delta < 0 ? `–${Math.abs(delta)}` : `+${delta}`
}

export function plural(count: number, noun: string): string {
  return `${count} ${count === 1 ? noun : `${noun}s`}`
}

export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}
