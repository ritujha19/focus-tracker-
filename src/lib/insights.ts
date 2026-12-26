import type { FocusSession, Task, TaskEvent } from '../types'
import { addDaysISO, dayIndexOf, parseISO, toISO } from './date'

export type Range = 'week' | 'month' | '12w'
export interface Bucket { label: string; dates: string[] }

/** Days for "this week" and "this month", whole weeks for the last 12 weeks. */
export function bucketsFor(range: Range, now: Date): Bucket[] {
  const mon = addDaysISO(toISO(now), -dayIndexOf(now))
  if (range === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDaysISO(mon, i); return { label: parseISO(d).toLocaleDateString(undefined, { weekday: 'short' }), dates: [d] } })
  if (range === 'month') {
    const y = now.getFullYear(), m = now.getMonth()
    return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => ({ label: String(i + 1), dates: [toISO(new Date(y, m, i + 1))] }))
  }
  return Array.from({ length: 12 }, (_, i) => {
    const start = addDaysISO(mon, -7 * (11 - i))
    return { label: parseISO(start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), dates: Array.from({ length: 7 }, (_, j) => addDaysISO(start, j)) }
  })
}

const dayOf = (s: FocusSession) => toISO(new Date(s.endedAt))

/** Task completion and time spent are separate numbers on purpose. */
export function bucketStats(b: Bucket, tasks: Task[], sessions: FocusSession[], today: string) {
  const set = new Set(b.dates)
  const sched = tasks.filter((t) => t.status !== 'removed' && t.scheduledDate && set.has(t.scheduledDate))
  const past = sched.filter((t) => t.scheduledDate! <= today) // days that haven't happened yet don't count against you
  const focus = sessions.filter((s) => s.kind === 'focus' && set.has(dayOf(s)))
  return {
    label: b.label,
    planned: sched.length,
    done: sched.filter((t) => t.status === 'done').length,
    plannedPast: past.length,
    donePast: past.filter((t) => t.status === 'done').length,
    rate: past.length ? Math.round((past.filter((t) => t.status === 'done').length / past.length) * 100) : null,
    plannedMin: sched.reduce((s, t) => s + t.estimateMin, 0),
    focusMin: Math.round(focus.reduce((a, s) => a + s.actualSec, 0) / 60),
    finished: focus.filter((s) => s.reachedZero).length,
  }
}

export function focusByCategory(dates: string[], tasks: Task[], sessions: FocusSession[]) {
  const set = new Set(dates)
  const out: Record<string, number> = {}
  for (const s of sessions) {
    if (s.kind !== 'focus' || !set.has(dayOf(s))) continue
    const key = tasks.find((t) => t.id === s.taskId)?.categoryId ?? 'none'
    out[key] = (out[key] ?? 0) + s.actualSec
  }
  return Object.entries(out).map(([key, sec]) => ({ key, minutes: Math.round(sec / 60) })).filter((x) => x.minutes > 0).sort((a, b) => b.minutes - a.minutes)
}

/** Tasks pushed later at least twice (moving to a later day or to the backlog). */
export function movedOften(events: TaskEvent[], tasks: Task[]) {
  const count: Record<string, number> = {}
  for (const e of events) {
    if ((e.type !== 'postponed' && e.type !== 'rescheduled') || !e.fromDate) continue
    if (!e.toDate || e.toDate > e.fromDate) count[e.taskId] = (count[e.taskId] ?? 0) + 1
  }
  return Object.entries(count).filter(([, n]) => n >= 2).map(([id, n]) => ({ task: tasks.find((t) => t.id === id), n }))
    .filter((x): x is { task: Task; n: number } => !!x.task && x.task.status !== 'removed').sort((a, b) => b.n - a.n).slice(0, 6)
}
