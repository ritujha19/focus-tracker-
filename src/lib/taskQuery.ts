import type { Priority, Task } from '../types'

export interface Query {
  text: string
  status: 'auto' | 'open' | 'done' | 'removed' | 'active' | 'all' // auto = open, but everything while searching; active = open + done
  categoryId: string | 'all'
  projectId: string | 'all'
  priority: Priority | 'all'
  when: 'any' | 'today' | 'earlier' | 'upcoming' | 'nodate'
  sort: 'date' | 'deadline' | 'priority' | 'newest' | 'title'
}
export const DEFAULT_QUERY: Query = { text: '', status: 'auto', categoryId: 'all', projectId: 'all', priority: 'all', when: 'any', sort: 'date' }

const RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
const last = (v?: string) => v ?? '9999-99-99' // tasks without a date sort last

export function runQuery(tasks: Task[], q: Query, today: string): Task[] {
  const needle = q.text.trim().toLowerCase()
  const list = tasks.filter((t) => {
    const status = q.status === 'auto' ? (needle ? 'all' : 'open') : q.status
    if (status === 'active' ? t.status === 'removed' : status !== 'all' && t.status !== status) return false
    if (q.categoryId !== 'all' && t.categoryId !== q.categoryId) return false
    if (q.projectId !== 'all' && t.projectId !== q.projectId) return false
    if (q.priority !== 'all' && t.priority !== q.priority) return false
    if (q.when === 'today' && t.scheduledDate !== today) return false
    if (q.when === 'earlier' && !(t.scheduledDate && t.scheduledDate < today && t.status === 'open')) return false
    if (q.when === 'upcoming' && !(t.scheduledDate && t.scheduledDate > today)) return false
    if (q.when === 'nodate' && t.scheduledDate) return false
    if (needle) {
      const hay = `${t.title} ${t.description ?? ''} ${t.subtasks.map((s) => s.title).join(' ')}`.toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })
  const by = {
    date: (a: Task, b: Task) => last(a.scheduledDate).localeCompare(last(b.scheduledDate)) || RANK[a.priority] - RANK[b.priority],
    deadline: (a: Task, b: Task) => last(a.deadline).localeCompare(last(b.deadline)) || RANK[a.priority] - RANK[b.priority],
    priority: (a: Task, b: Task) => RANK[a.priority] - RANK[b.priority] || last(a.scheduledDate).localeCompare(last(b.scheduledDate)),
    newest: (a: Task, b: Task) => b.createdAt.localeCompare(a.createdAt),
    title: (a: Task, b: Task) => a.title.localeCompare(b.title),
  }[q.sort]
  return [...list].sort(by)
}
