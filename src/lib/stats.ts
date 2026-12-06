import type { CategoryId } from '../types'
import type { UserData } from '../hooks/useData'
import type { Prefs } from '../hooks/usePrefs'
import { dayIndexOf, parseISO } from './date'

/** Same rules the dashboard uses, so statistics match what you were asked to do that day. */
export function applyPrefs<T extends { oneTime?: boolean }>(list: T[], prefs: Prefs, date: string): T[] {
  const shown = prefs.scheduledEnabled ? list : list.filter((t) => t.oneTime)
  const cap = prefs.busy[date]
  return cap ? shown.slice(0, cap) : shown
}

export interface DayItem {
  id: string; title: string; category: CategoryId; durationMin: number | null
  status: 'done' | 'skipped' | 'open'
  focusSec: number   // time the timer actually ran
  sessions: number   // timer runs that reached zero (NOT the same as "task completed")
  note?: string
}

/** Everything that belongs to one date: today's timetable plus any task that has history. */
export function dayItems(d: UserData, date: string, prefs?: Prefs): DayItem[] {
  const recs = d.records[date] ?? {}
  const all = [...d.weekly[dayIndexOf(parseISO(date))].map((t) => ({ ...t, oneTime: false })), ...(d.oneTime[date] ?? []).map((t) => ({ ...t, oneTime: true }))]
  const current = prefs ? applyPrefs(all, prefs, date) : all
  const seen = new Set(current.map((t) => t.id))
  const toItem = (id: string, src: { title: string; category: CategoryId; durationMin: number | null }): DayItem => {
    const r = recs[id]
    return { id, title: src.title, category: src.category, durationMin: src.durationMin, status: r?.status ?? 'open', focusSec: r?.focusSec ?? 0, sessions: r?.sessions ?? 0, note: r?.note }
  }
  const deleted = Object.entries(recs).filter(([id]) => !seen.has(id)).map(([id, r]) => toItem(id, r))
    .filter((i) => i.status !== 'open' || i.focusSec > 0) // deleted tasks only count if they had real activity
  return [...current.map((t) => toItem(t.id, t)), ...deleted]
}

/** Days up to today, plus any future day where you already did something. */
export function periodItems(d: UserData, dates: string[], todayISO: string, prefs?: Prefs): DayItem[] {
  return dates.flatMap((date) => {
    const items = dayItems(d, date, prefs)
    return date <= todayISO || items.some((i) => i.status !== 'open' || i.focusSec > 0) ? items : []
  })
}

export function totals(items: DayItem[]) {
  const planned = items.length
  const done = items.filter((i) => i.status === 'done').length
  return {
    planned, done,
    skipped: items.filter((i) => i.status === 'skipped').length,
    focusSec: items.reduce((s, i) => s + i.focusSec, 0),
    sessions: items.reduce((s, i) => s + i.sessions, 0),
    pct: planned ? Math.round((done / planned) * 100) : 0,
  }
}

export function focusByCategory(items: DayItem[]) {
  const out: Partial<Record<CategoryId, number>> = {}
  for (const i of items) if (i.focusSec > 0) out[i.category] = (out[i.category] ?? 0) + i.focusSec
  return out
}

export const toCSV = (rows: string[][]) =>
  rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\r\n')
