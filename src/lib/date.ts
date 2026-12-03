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
