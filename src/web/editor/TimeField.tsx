import { useState } from 'react'
import { formatTime, parseTime } from '../../shared/time.ts'

type TimeFieldProps =
  | { value: number; onChange: (value: number) => void; optional?: false; placeholder?: string; label: string }
  | { value: number | null; onChange: (value: number | null) => void; optional: true; placeholder?: string; label: string }

export function TimeField(props: TimeFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (props.value === null ? '' : formatTime(props.value))

  function commit() {
    if (draft === null) return
    const parsed = parseTime(draft)
    if (props.optional) props.onChange(parsed)
    else if (parsed !== null) props.onChange(parsed)
    setDraft(null)
  }

  return (
    <input
      className="input time-field"
      value={shown}
      placeholder={props.placeholder ?? '0:00'}
      aria-label={props.label}
      inputMode="numeric"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
    />
  )
}
