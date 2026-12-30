import { describe, expect, it } from 'vitest'
import { mergeSnapshots, normalizeSnapshot } from './snapshot'
import type { Category, Task } from '../types'

const cats: Category[] = [{ id: 'other', name: 'Other', color: '#999' }]
const t = (id: string, title: string, createdAt = '2026-01-01'): Task => ({ id, title, categoryId: 'other', priority: 'medium', estimateMin: 25, subtasks: [], status: 'open', createdAt })

describe('normalizeSnapshot', () => {
  it('fills in everything missing, so older or partial data is safe to load', () => {
    const n = normalizeSnapshot({}, cats)
    expect(n.tasks).toEqual([]); expect(n.categories).toEqual(cats); expect(n.settings).toEqual({})
  })
  it('adds missing subtasks and sorts tasks by creation time', () => {
    const old = { ...t('b', 'second', '2026-02-01'), subtasks: undefined } as unknown as Task
    const n = normalizeSnapshot({ tasks: [old, t('a', 'first', '2026-01-01')] }, cats)
    expect(n.tasks.map((x) => x.id)).toEqual(['a', 'b']); expect(n.tasks[1].subtasks).toEqual([])
  })
  it('output order is stable (matters for change detection)', () => {
    expect(Object.keys(normalizeSnapshot({}, cats))).toEqual(['tasks', 'categories', 'events', 'sessions', 'rules', 'commitments', 'projects', 'settings'])
  })
})

describe('mergeSnapshots', () => {
  const local = normalizeSnapshot({ tasks: [t('1', 'mine'), t('2', 'only here')], settings: { theme: 'dark', name: 'Local' } }, cats)
  const remote = { tasks: [t('1', 'theirs'), t('3', 'only in account')], settings: { name: 'Account' } }
  const m = mergeSnapshots(local, remote)
  it('keeps everything from both sides', () => expect(m.tasks!.map((x) => x.id).sort()).toEqual(['1', '2', '3']))
  it('on the same task, this device wins', () => expect(m.tasks!.find((x) => x.id === '1')!.title).toBe('mine'))
  it('the account\'s preferences win', () => expect(m.settings).toEqual({ theme: 'dark', name: 'Account' }))
  it('never duplicates', () => expect(new Set(m.tasks!.map((x) => x.id)).size).toBe(m.tasks!.length))
})
