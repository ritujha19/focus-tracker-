import type { Commitment, RecurringRule, Task, WorkHours } from '../types'
import { addDaysISO, dayIndexOf, parseISO } from './date'

const RANK = { high: 0, medium: 1, low: 2 }

/** Order inside one day: your manual order first, then priority, then creation time. */
export const compareInDay = (a: Task, b: Task) =>
  (a.order ?? 1e9) - (b.order ?? 1e9) || RANK[a.priority] - RANK[b.priority] || a.createdAt.localeCompare(b.createdAt)
export const sortDay = (ts: Task[]) => [...ts].sort(compareInDay)

const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
export const commitmentsOn = (cs: Commitment[], weekday: number) =>
  cs.filter((c) => c.weekdays.includes(weekday)).sort((a, b) => a.start.localeCompare(b.start))
export const plannedMin = (ts: Task[]) => ts.reduce((s, t) => s + t.estimateMin, 0)

/** Working hours minus fixed commitments inside them (overlapping commitments are counted once). */
export function availableMin(w: WorkHours, fixed: Commitment[]): number {
  if (!w.enabled) return 0
  const ws = toMin(w.start), we = toMin(w.end)
  if (we <= ws) return 0
  const spans = fixed.map((c) => [Math.max(ws, toMin(c.start)), Math.min(we, toMin(c.end))] as const)
    .filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])
  let busy = 0, lastEnd = -1
  for (const [a, b] of spans) {
    const from = Math.max(a, lastEnd)
    if (b > from) { busy += b - from; lastEnd = b }
  }
  return we - ws - busy
}

export const HORIZON_DAYS = 28

/** Tasks that should exist for today + 28 days but don't yet. Ids are deterministic, so running twice never duplicates. */
export function generateTasks(rules: RecurringRule[], tasks: Task[], todayISO: string): Task[] {
  const have = new Set(tasks.filter((t) => t.ruleId).map((t) => `${t.ruleId}|${t.ruleDate}`)) // includes done and removed ones
  const out: Task[] = []
  for (const r of rules) {
    if (!r.active) continue
    for (let i = 0; i < HORIZON_DAYS; i++) {
      const date = addDaysISO(todayISO, i)
      if (date < r.startDate || (r.endDate && date > r.endDate)) continue
      if (!r.weekdays.includes(dayIndexOf(parseISO(date))) || have.has(`${r.id}|${date}`)) continue
      out.push({
        id: `rule-${r.id}-${date}`, title: r.title, categoryId: r.categoryId, priority: r.priority, estimateMin: r.estimateMin,
        scheduledDate: date, subtasks: [], status: 'open', createdAt: new Date().toISOString(), ruleId: r.id, ruleDate: date,
      })
    }
  }
  return out
}
