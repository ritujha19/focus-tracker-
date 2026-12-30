import { describe, expect, it } from 'vitest'
import { suggestPlan, urgency, type PlanContext } from './restart'
import type { Task } from '../types'

const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, title: id, categoryId: 'other', priority: 'medium', estimateMin: 60, subtasks: [], status: 'open', createdAt: '2026-01-01', scheduledDate: '2026-12-20', ...extra })
const hours = Array.from({ length: 7 }, () => ({ enabled: true, start: '09:00', end: '12:00' })) // 3 h free every day
const ctx: PlanContext = { workHours: hours, commitments: [], start: '2026-12-23', today: '2026-12-23', days: 14 }
const plan = (cands: Task[], all: Task[] = cands, c = ctx) => new Map(suggestPlan(cands, all, c).map((s) => [s.taskId, s]))

describe('urgency order', () => {
  it('deadline first, then priority', () => {
    const list = [task('none'), task('soon', { deadline: '2026-12-24' }), task('later', { deadline: '2026-12-30' }), task('hi', { priority: 'high' })]
    expect(list.sort(urgency).map((t) => t.id)).toEqual(['soon', 'later', 'hi', 'none'])
  })
})

describe('suggestPlan', () => {
  it('fills a day up to its free time, then moves on', () => {
    const p = plan([task('a'), task('b'), task('c'), task('d')]) // 4 x 60 min into 3 h days
    expect([...p.values()].map((s) => s.date)).toEqual(['2026-12-23', '2026-12-23', '2026-12-23', '2026-12-24'])
  })
  it('counts what is already planned on a day', () => {
    const busy = task('busy', { scheduledDate: '2026-12-23', estimateMin: 150 })
    expect(plan([task('a', { estimateMin: 60 })], [task('a', { estimateMin: 60 }), busy]).get('a')!.date).toBe('2026-12-24')
  })
  it('puts the task with the nearest deadline first', () => {
    const p = plan([task('relaxed'), task('urgent', { deadline: '2026-12-23' })])
    expect(p.get('urgent')!.date).toBe('2026-12-23')
  })
  it('flags a day that is after the deadline, without judging', () => {
    const full = [1, 2, 3].map((i) => task(`f${i}`, { scheduledDate: '2026-12-23' }))
    const p = plan([task('x', { deadline: '2026-12-23' })], [task('x', { deadline: '2026-12-23' }), ...full])
    expect(p.get('x')).toMatchObject({ action: 'move', date: '2026-12-24', flag: 'afterDeadline' })
  })
  it('a task longer than any free day goes on the roomiest day and is flagged', () => {
    expect(plan([task('huge', { estimateMin: 500 })]).get('huge')).toMatchObject({ action: 'move', flag: 'tight' })
  })
  it('skips days off, and sends tasks to the backlog when nothing is free', () => {
    const off = { ...ctx, workHours: hours.map((h, i) => ({ ...h, enabled: i === 2 })) } // only Wednesdays
    expect(plan([task('a')], [task('a')], off).get('a')!.date).toBe('2026-12-23')
    expect(plan([task('a')], [task('a')], { ...ctx, workHours: hours.map((h) => ({ ...h, enabled: false })) }).get('a')).toMatchObject({ action: 'later', flag: 'noSpace' })
  })
  it('suggests removing a missed repeat, because the next one already exists', () => {
    expect(plan([task('r', { ruleId: 'rule1' })]).get('r')).toMatchObject({ action: 'remove', flag: 'repeat' })
    expect(plan([task('r', { ruleId: 'rule1', scheduledDate: '2026-12-23' })]).get('r')!.action).toBe('move') // today's repeat is normal
  })
  it('never plans the same minutes twice', () => {
    const p = [...plan(Array.from({ length: 9 }, (_, i) => task(`t${i}`))).values()]
    const perDay = new Map<string, number>()
    for (const s of p) perDay.set(s.date!, (perDay.get(s.date!) ?? 0) + 60)
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(180)
  })
})
