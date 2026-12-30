import { describe, expect, it } from 'vitest'
import { DEFAULT_QUERY, runQuery } from './taskQuery'
import type { Task } from '../types'

const t = (id: string, extra: Partial<Task> = {}): Task => ({ id, title: id, categoryId: 'other', priority: 'medium', estimateMin: 25, subtasks: [], status: 'open', createdAt: '2026-01-01', ...extra })
const today = '2026-12-23'
const tasks = [t('Open one', { scheduledDate: today }), t('Finished report', { status: 'done' }), t('Old removed note', { status: 'removed' }), t('Past thing', { scheduledDate: '2026-12-20' }), t('Future', { scheduledDate: '2027-01-02' })]
const q = (p: Partial<typeof DEFAULT_QUERY>) => runQuery(tasks, { ...DEFAULT_QUERY, ...p }, today).map((x) => x.id)

describe('runQuery', () => {
  it('shows only open tasks by default', () => expect(q({}).sort()).toEqual(['Future', 'Open one', 'Past thing']))
  it('searching finds done and removed tasks too (the bug you reported)', () => {
    expect(q({ text: 'finished' })).toEqual(['Finished report'])
    expect(q({ text: 'removed' })).toEqual(['Old removed note'])
  })
  it('"Open only" really means open only, even while searching', () => expect(q({ text: 'finished', status: 'open' })).toEqual([]))
  it('earlier / upcoming / today filters', () => {
    expect(q({ when: 'earlier' })).toEqual(['Past thing'])
    expect(q({ when: 'upcoming' })).toEqual(['Future'])
    expect(q({ when: 'today' })).toEqual(['Open one'])
  })
  it('searches notes and steps as well as titles', () => {
    const rich = [t('A', { description: 'buy stamps' }), t('B', { subtasks: [{ id: 's', title: 'call the bank', done: false }] })]
    expect(runQuery(rich, { ...DEFAULT_QUERY, text: 'stamps' }, today).map((x) => x.id)).toEqual(['A'])
    expect(runQuery(rich, { ...DEFAULT_QUERY, text: 'bank' }, today).map((x) => x.id)).toEqual(['B'])
  })
})
