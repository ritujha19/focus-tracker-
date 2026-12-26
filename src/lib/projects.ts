import type { FocusSession, Project, Task } from '../types'
import { parseISO } from './date'

export function projectStats(p: Project, tasks: Task[], sessions: FocusSession[]) {
  const mine = tasks.filter((t) => t.projectId === p.id && t.status !== 'removed')
  const ids = new Set(mine.map((t) => t.id))
  const done = mine.filter((t) => t.status === 'done').length
  return {
    tasks: mine, total: mine.length, done,
    pct: mine.length ? Math.round((done / mine.length) * 100) : 0,
    plannedMin: mine.reduce((s, t) => s + t.estimateMin, 0),
    focusSec: sessions.filter((s) => s.kind === 'focus' && s.taskId && ids.has(s.taskId)).reduce((a, s) => a + s.actualSec, 0),
  }
}

export const daysUntil = (iso: string, todayISO: string) => Math.round((parseISO(iso).getTime() - parseISO(todayISO).getTime()) / 86_400_000)
