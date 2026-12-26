import type { Commitment, Task, WorkHours } from '../types'
import { addDaysISO, dayIndexOf, parseISO } from './date'
import { availableMin, commitmentsOn, plannedMin } from './planner'

export interface Suggestion {
  taskId: string
  action: 'move' | 'later' | 'remove'
  date?: string
  flag?: 'afterDeadline' | 'tight' | 'repeat' | 'noSpace'
}
export interface PlanContext { workHours: WorkHours[]; commitments: Commitment[]; start: string; today: string; days: number }

const RANK = { high: 0, medium: 1, low: 2 }
const FAR = '9999-99-99'

/** Most urgent first: nearest deadline, then priority, then how long it has been waiting, then shortest. */
export const urgency = (a: Task, b: Task) =>
  (a.deadline ?? FAR).localeCompare(b.deadline ?? FAR) || RANK[a.priority] - RANK[b.priority] ||
  (a.scheduledDate ?? FAR).localeCompare(b.scheduledDate ?? FAR) || a.estimateMin - b.estimateMin

/** Free minutes per day: working hours minus commitments minus tasks that are staying where they are. */
export function dayCapacities(all: Task[], leaving: Set<string>, ctx: PlanContext) {
  return Array.from({ length: ctx.days }, (_, i) => {
    const date = addDaysISO(ctx.start, i)
    const wd = dayIndexOf(parseISO(date))
    const avail = availableMin(ctx.workHours[wd], commitmentsOn(ctx.commitments, wd))
    const used = plannedMin(all.filter((t) => t.scheduledDate === date && t.status !== 'removed' && !leaving.has(t.id)))
    return { date, left: Math.max(0, avail - used) }
  })
}

/** Greedy plan: place the most urgent tasks first, on the earliest day with enough free time. */
export function suggestPlan(candidates: Task[], all: Task[], ctx: PlanContext): Suggestion[] {
  const caps = dayCapacities(all, new Set(candidates.map((c) => c.id)), ctx)
  const out: Suggestion[] = []
  for (const t of [...candidates].sort(urgency)) {
    // A missed instance of a repeating task: the next one already exists, so don't pile it onto today.
    if (t.ruleId && t.scheduledDate && t.scheduledDate < ctx.today) { out.push({ taskId: t.id, action: 'remove', flag: 'repeat' }); continue }

    let flag: Suggestion['flag']
    let i = caps.findIndex((c) => c.left >= t.estimateMin && (!t.deadline || c.date <= t.deadline))
    if (i < 0) {
      i = caps.findIndex((c) => c.left >= t.estimateMin)
      if (i >= 0 && t.deadline) flag = 'afterDeadline'
    }
    if (i < 0) { // too long for any single day: use the day with the most room
      const best = caps.reduce((b, c, j) => (c.left > caps[b].left ? j : b), 0)
      if (caps[best].left > 0) { i = best; flag = 'tight' }
    }
    if (i < 0) { out.push({ taskId: t.id, action: 'later', flag: 'noSpace' }); continue }
    caps[i].left = Math.max(0, caps[i].left - t.estimateMin)
    out.push({ taskId: t.id, action: 'move', date: caps[i].date, flag })
  }
  return out
}
