import type { DayIndex } from '../types'

/** JS getDay(): Sun=0..Sat=6. We want Mon=0..Sun=6. */
export const dayIndexOf = (d: Date): DayIndex => ((d.getDay() + 6) % 7) as DayIndex

export const formatLongDate = (d: Date) =>
  d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

export const formatLong = (d: Date) =>
  d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const greetingFor = (d: Date) =>
  d.getHours() < 12 ? 'Good morning' : d.getHours() < 18 ? 'Good afternoon' : 'Good evening'

export function relativeDay(date: string, today: string): string {
  const delta = Math.round((parseISO(date).getTime() - parseISO(today).getTime()) / 86_400_000)
  if (delta === 0) return 'Today'
  if (delta === 1) return 'Tomorrow'
  if (delta === -1) return 'Yesterday'
  if (delta > 1 && delta < 7) return parseISO(date).toLocaleDateString(undefined, { weekday: 'long' })
  return parseISO(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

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

/** Local YYYY-MM-DD (toISOString() would shift the date by timezone). */
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDaysISO = (s: string, n: number) => {
  const d = parseISO(s)
  d.setDate(d.getDate() + n) // setDate handles month ends and daylight saving
  return toISO(d)
}
/** The 7 dates (Mon..Sun) of the week containing `now`. */
export const weekDatesOf = (now: Date) => {
  const mon = toISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIndexOf(now)))
  return Array.from({ length: 7 }, (_, i) => addDaysISO(mon, i))
}
