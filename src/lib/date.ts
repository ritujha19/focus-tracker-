import type { DayIndex } from '../types'

/** JS getDay(): Sun=0..Sat=6. We want Mon=0..Sun=6. */
export const dayIndexOf = (d: Date): DayIndex => ((d.getDay() + 6) % 7) as DayIndex

export const formatLongDate = (d: Date) =>
  d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

export function formatMinutes(min: number | null): string {
  if (min === null) return 'Untimed'
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** 4500 -> "1:15:00", 90 -> "01:30" */
export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}
