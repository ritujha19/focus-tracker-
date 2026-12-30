import { describe, expect, it } from 'vitest'
import { availableMin, compareInDay, generateTasks } from './planner'
import type { Commitment, RecurringRule, Task } from '../types'

const com = (start: string, end: string): Commitment => ({ id: start, title: 'x', kind: 'commitment', weekdays: [0], start, end })
const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, title: id, categoryId: 'other', priority: 'medium', estimateMin: 30, subtasks: [], status: 'open', createdAt: '2026-01-01', ...extra })

describe('availableMin', () => {
  const day = { enabled: true, start: '09:00', end: '17:00' }
  it('is working hours minus commitments', () => expect(availableMin(day, [com('12:00', '13:00')])).toBe(7 * 60))
  it('counts overlapping commitments once', () => expect(availableMin(day, [com('12:00', '13:00'), com('12:30', '14:00')])).toBe(8 * 60 - 120))
  it('ignores the part of a commitment outside working hours', () => expect(availableMin(day, [com('06:00', '10:00')])).toBe(7 * 60))
  it('is 0 on a day off or with reversed hours', () => {
    expect(availableMin({ ...day, enabled: false }, [])).toBe(0)
    expect(availableMin({ enabled: true, start: '17:00', end: '09:00' }, [])).toBe(0)
  })
})

describe('compareInDay', () => {
  it('manual order first, then priority', () => {
    const list = [task('low', { priority: 'low' }), task('high', { priority: 'high' }), task('manual', { order: 0, priority: 'low' })]
    expect(list.sort(compareInDay).map((t) => t.id)).toEqual(['manual', 'high', 'low'])
  })
})

describe('generateTasks (repeating tasks)', () => {
  const rule: RecurringRule = { id: 'r1', title: 'Gym', categoryId: 'other', priority: 'medium', estimateMin: 45, weekdays: [0, 2], startDate: '2026-12-21', active: true }
  it('creates a task on each matching weekday for the next 28 days', () => {
    const out = generateTasks([rule], [], '2026-12-23') // Wednesday
    expect(out).toHaveLength(8)
    expect(out.every((t) => ['Mon', 'Wed'].includes(new Date(t.scheduledDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })))).toBe(true)
  })
  it('running twice never duplicates (ids are deterministic)', () => {
    const first = generateTasks([rule], [], '2026-12-23')
    expect(generateTasks([rule], first, '2026-12-23')).toEqual([])
    expect(new Set(first.map((t) => t.id)).size).toBe(first.length)
  })
  it('does not bring back a day you removed or completed', () => {
    const first = generateTasks([rule], [], '2026-12-23')
    const changed = first.map((t, i) => (i === 0 ? { ...t, status: 'removed' as const } : t))
    expect(generateTasks([rule], changed, '2026-12-23')).toEqual([])
  })
  it('respects pause, start and end dates', () => {
    expect(generateTasks([{ ...rule, active: false }], [], '2026-12-23')).toEqual([])
    expect(generateTasks([{ ...rule, startDate: '2027-01-04' }], [], '2026-12-23').every((t) => t.scheduledDate! >= '2027-01-04')).toBe(true)
    expect(generateTasks([{ ...rule, endDate: '2026-12-28' }], [], '2026-12-23').map((t) => t.scheduledDate)).toEqual(['2026-12-23', '2026-12-28'])
  })
})
