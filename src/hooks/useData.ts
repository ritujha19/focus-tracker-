import { useEffect, useMemo, useState } from 'react'
import type { CategoryId, DayIndex, Task } from '../types'
import { DEFAULT_SCHEDULE } from '../data/schedule'
import { addDaysISO, dayIndexOf, parseISO } from '../lib/date'

export interface TaskInput { title: string; category: CategoryId; durationMin: number | null }
/** One saved entry per (date, task). Keeps a snapshot so history survives later edits/deletes. */
export interface DayRecord extends TaskInput { status?: 'done' | 'skipped'; note?: string; focusSec?: number; sessions?: number }
export interface UserData {
  weekly: Record<DayIndex, Task[]>                   // YOUR editable copy of the template
  oneTime: Record<string, Task[]>                    // date -> one-off tasks
  records: Record<string, Record<string, DayRecord>> // date -> task id -> record
}
export interface EditActions {
  save: (id: string, input: TaskInput, note: string) => void
  postpone: (id: string) => void
  move: (id: string, dir: -1 | 1) => void
  remove: (id: string) => void
  canMove: (id: string, dir: -1 | 1) => boolean
}

const KEY = 'ft.data.v1'
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const defaults = (): UserData => ({ weekly: clone(DEFAULT_SCHEDULE), oneTime: {}, records: {} })

function load(): UserData {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (p?.weekly && p?.oneTime && p?.records) return p
  } catch { /* corrupted: fall back to defaults */ }
  return defaults()
}

/** Instance ids look like "2026-12-07|d0-t1": the date plus the task's own id. */
export const splitId = (id: string) => {
  const i = id.indexOf('|')
  return { date: id.slice(0, i), base: id.slice(i + 1) }
}

const dayOf = (date: string) => dayIndexOf(parseISO(date))
const kindOf = (d: UserData, date: string, base: string) => (d.oneTime[date]?.some((t) => t.id === base) ? 'once' : 'weekly')
const listOf = (d: UserData, date: string, kind: string) => (kind === 'once' ? d.oneTime[date] ?? [] : d.weekly[dayOf(date)])
const taskOf = (d: UserData, date: string, base: string) => listOf(d, date, kindOf(d, date, base)).find((t) => t.id === base)

function withList(d: UserData, date: string, kind: string, fn: (l: Task[]) => Task[]): UserData {
  if (kind === 'once') return { ...d, oneTime: { ...d.oneTime, [date]: fn(d.oneTime[date] ?? []) } }
  const day = dayOf(date)
  return { ...d, weekly: { ...d.weekly, [day]: fn(d.weekly[day]) } }
}

function withRecord(d: UserData, date: string, base: string, snap: TaskInput, patch: Partial<DayRecord>): UserData {
  const day = { ...(d.records[date] ?? {}) }
  const prev = day[base]
  const next: DayRecord = { ...prev, title: snap.title, category: snap.category, durationMin: snap.durationMin, ...patch }
  if (!next.status && !next.note && !next.focusSec && !next.sessions) delete day[base] // nothing worth storing
  else day[base] = next
  return { ...d, records: { ...d.records, [date]: day } }
}

export function useData(weekDates: string[]) {
  const [data, setData] = useState<UserData>(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* storage blocked/full */ }
  }, [data])

  // The week as the UI sees it: template + one-offs, with ids made unique per date.
  const { schedule, doneIds, skippedIds } = useMemo(() => {
    const schedule = {} as Record<DayIndex, Task[]>
    const doneIds = new Set<string>()
    const skippedIds = new Set<string>()
    weekDates.forEach((date, i) => {
      const recs = data.records[date] ?? {}
      const once = data.oneTime[date] ?? []
      schedule[i as DayIndex] = [...data.weekly[i as DayIndex], ...once].map((t) => ({
        ...t, id: `${date}|${t.id}`, note: recs[t.id]?.note, oneTime: once.includes(t),
      }))
      for (const [base, r] of Object.entries(recs)) {
        if (r.status === 'done') doneIds.add(`${date}|${base}`)
        else if (r.status === 'skipped') skippedIds.add(`${date}|${base}`)
      }
    })
    return { schedule, doneIds, skippedIds }
  }, [data, weekDates])

  const setStatus = (id: string, status: 'done' | 'skipped' | undefined) =>
    setData((d) => {
      const { date, base } = splitId(id)
      const t = taskOf(d, date, base)
      return t ? withRecord(d, date, base, t, { status }) : d
    })

  const add = (date: string, input: TaskInput, repeat: boolean) =>
    setData((d) => withList(d, date, repeat ? 'weekly' : 'once', (l) => [...l, { id: `u${Date.now()}`, ...input }]))

  /** Called by the timer: adds seconds of real focus (and a finished-session count) to that day's record. */
  const logFocus = (id: string, sec: number, sessionDone: boolean) =>
    setData((d) => {
      const { date, base } = splitId(id)
      const t = taskOf(d, date, base)
      if (!t) return d
      const prev = d.records[date]?.[base]
      return withRecord(d, date, base, t, { focusSec: (prev?.focusSec ?? 0) + sec, sessions: (prev?.sessions ?? 0) + (sessionDone ? 1 : 0) })
    })

  const edit: EditActions = {
    save: (id, input, note) =>
      setData((d) => {
        const { date, base } = splitId(id)
        const edited = withList(d, date, kindOf(d, date, base), (l) => l.map((t) => (t.id === base ? { ...t, ...input } : t)))
        return withRecord(edited, date, base, input, { note: note || undefined })
      }),
    remove: (id) =>
      setData((d) => {
        const { date, base } = splitId(id)
        return withList(d, date, kindOf(d, date, base), (l) => l.filter((t) => t.id !== base))
      }), // the history record stays
    move: (id, dir) =>
      setData((d) => {
        const { date, base } = splitId(id)
        return withList(d, date, kindOf(d, date, base), (l) => {
          const i = l.findIndex((t) => t.id === base), j = i + dir
          if (i < 0 || j < 0 || j >= l.length) return l
          const n = [...l]; [n[i], n[j]] = [n[j], n[i]]
          return n
        })
      }),
    canMove: (id, dir) => {
      const { date, base } = splitId(id)
      const l = listOf(data, date, kindOf(data, date, base))
      const i = l.findIndex((t) => t.id === base)
      return i >= 0 && i + dir >= 0 && i + dir < l.length
    },
    postpone: (id) =>
      setData((d) => {
        const { date, base } = splitId(id)
        const t = taskOf(d, date, base)
        if (!t) return d
        const kind = kindOf(d, date, base)
        // one-off: move it. Recurring: mark today's as skipped (the template stays intact).
        const n = kind === 'once' ? withList(d, date, kind, (l) => l.filter((x) => x.id !== base)) : withRecord(d, date, base, t, { status: 'skipped' })
        const tomorrow = addDaysISO(date, 1)
        const copy: Task = { id: `u${Date.now()}`, title: t.title, category: t.category, durationMin: t.durationMin }
        return { ...n, oneTime: { ...n.oneTime, [tomorrow]: [...(n.oneTime[tomorrow] ?? []), copy] } }
      }),
  }

  return {
    schedule, doneIds, skippedIds, setStatus, add, edit, logFocus, userData: data,
    restoreTimetable: () => setData((d) => ({ ...d, weekly: clone(DEFAULT_SCHEDULE) })),
  }
}
