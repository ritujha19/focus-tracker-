import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Category, Commitment, FocusSession, Project, RecurringRule, RestartDecision, NewTask, Settings, Snapshot, Task, TaskEvent, TaskEventType, TaskPatch } from './types'
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './data/defaults'
import { getAll, put, putMany, remove, replaceAll as replaceAllRecords } from './lib/db'
import { compareInDay, generateTasks } from './lib/planner'
import { dayIndexOf, parseISO, toISO } from './lib/date'
import { mergeSnapshots, normalizeSnapshot } from './lib/snapshot'

const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const normalize = (t: Task): Task => ({ ...t, subtasks: t.subtasks ?? [] }) // Stage 1 tasks had no subtasks
const resetSteps = (t: Task) => t.subtasks.map((s) => ({ ...s, done: false })) // a fresh start for postponed / restored tasks
const SAVE_ERROR = 'Your browser blocked the local database, so changes may not be saved after you close this tab.'

/** Settings stay in localStorage: they are tiny and the theme must apply instantly on load. */
function usePersistent<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw) as T } catch { /* start fresh */ }
    return initial
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* blocked */ } }, [key, value])
  return [value, setValue] as const
}

interface Store {
  tasks: Task[]
  categories: Category[]
  events: TaskEvent[]
  sessions: FocusSession[]
  settings: Settings
  rawSettings: Partial<Settings>
  error: string | null
  addTask: (input: NewTask) => void
  updateTask: (id: string, patch: TaskPatch) => void
  toggleDone: (id: string) => void
  moveTask: (id: string, toDate: string | undefined, kind: 'postponed' | 'rescheduled') => void
  removeTask: (id: string) => void
  restoreTask: (id: string) => void
  addCategory: (name: string, color: string) => void
  updateCategory: (id: string, patch: Partial<Omit<Category, 'id'>>) => void
  deleteCategory: (id: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  addSession: (s: Omit<FocusSession, 'id'>) => void
  rules: RecurringRule[]
  commitments: Commitment[]
  projects: Project[]
  addProject: (p: Omit<Project, 'id' | 'createdAt'>) => void
  updateProject: (id: string, patch: Partial<Omit<Project, 'id' | 'createdAt'>>) => void
  deleteProject: (id: string) => void
  placeTask: (id: string, date: string, beforeId?: string) => void
  applyRestart: (decisions: RestartDecision[]) => void
  cancelRestart: (id: string) => void
  addRule: (r: Omit<RecurringRule, 'id'>) => void
  updateRule: (id: string, patch: Partial<Omit<RecurringRule, 'id'>>) => void
  deleteRule: (id: string) => void
  addCommitment: (c: Omit<Commitment, 'id'>) => void
  updateCommitment: (id: string, patch: Partial<Omit<Commitment, 'id'>>) => void
  deleteCommitment: (id: string) => void
  exportData: () => Snapshot
  replaceAll: (data: Partial<Snapshot>) => Promise<Snapshot>
  mergeIn: (data: Partial<Snapshot>) => Promise<Snapshot>
}
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [events, setEvents] = useState<TaskEvent[]>([])
  const [sessions, setSessions] = useState<FocusSession[]>([])
  const [rules, setRules] = useState<RecurringRule[]>([])
  const [commitments, setCommitments] = useState<Commitment[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [day, setDay] = useState(() => toISO(new Date()))
  const [saved, setSaved] = usePersistent<Partial<Settings>>('ft2.settings', {})
  const settings: Settings = { ...DEFAULT_SETTINGS, ...saved }

  const tasksRef = useRef(tasks); tasksRef.current = tasks // latest values for event handlers
  const rulesRef = useRef(rules); rulesRef.current = rules

  // ---- load from IndexedDB (and import Stage 1 localStorage tasks once) ----
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        let ts = (await getAll<Task>('tasks')).map(normalize)
        let evs = await getAll<TaskEvent>('events')
        let cats = await getAll<Category>('categories')
        const sess = await getAll<FocusSession>('sessions')
        const rl = await getAll<RecurringRule>('rules')
        const cm = await getAll<Commitment>('commitments')
        const pj = await getAll<Project>('projects')
        if (cats.length === 0) { cats = DEFAULT_CATEGORIES; await putMany('categories', cats) }
        const old = localStorage.getItem('ft2.tasks')
        if (ts.length === 0 && old) {
          ts = (JSON.parse(old) as Task[]).map(normalize)
          evs = ts.map((t) => ({ id: `created-${t.id}`, taskId: t.id, at: t.createdAt, type: 'created' as const })) // fixed ids: safe if this runs twice
          await putMany('tasks', ts); await putMany('events', evs)
          localStorage.removeItem('ft2.tasks')
        }
        if (cancelled) return
        setTasks(ts.sort((a, b) => a.createdAt.localeCompare(b.createdAt))); setEvents(evs); setCategories(cats); setSessions(sess); setRules(rl); setCommitments(cm); setProjects(pj)
      } catch {
        if (cancelled) return
        setCategories(DEFAULT_CATEGORIES); setError(SAVE_ERROR) // still usable, just not saved
      }
      setReady(true)
    })()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', settings.theme === 'dark' || (settings.theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.theme])

  // Repeating tasks: make sure the next 28 days exist. Re-checks when rules change and when the date changes.
  useEffect(() => { const id = setInterval(() => setDay(toISO(new Date())), 60_000); return () => clearInterval(id) }, [])
  useEffect(() => {
    if (!ready) return
    const add = generateTasks(rules, tasksRef.current, day)
    if (!add.length) return
    setTasks((all) => { const have = new Set(all.map((t) => t.id)); return [...all, ...add.filter((t) => !have.has(t.id))] })
    putMany('tasks', add).catch(() => setError(SAVE_ERROR))
  }, [ready, rules, day])

  const value = useMemo<Store>(() => {
    const save = (p: Promise<unknown>) => { p.catch(() => setError(SAVE_ERROR)) }
    const find = (id: string) => tasksRef.current.find((t) => t.id === id)
    const record = (taskId: string, type: TaskEventType, extra: Partial<TaskEvent> = {}) => {
      const e: TaskEvent = { id: uid(), taskId, at: new Date().toISOString(), type, ...extra }
      setEvents((x) => [...x, e]); save(put('events', e))
    }
    const commit = (t: Task) => { setTasks((all) => all.map((x) => (x.id === t.id ? t : x))); save(put('tasks', t)) }
    const purge = (id: string) => { setTasks((all) => all.filter((x) => x.id !== id)); save(remove('tasks', id)) }
    const replaceData = async (data: Partial<Snapshot>): Promise<Snapshot> => {
      const normalized = normalizeSnapshot(data, DEFAULT_CATEGORIES)
      try {
        await replaceAllRecords({
          tasks: normalized.tasks,
          categories: normalized.categories,
          events: normalized.events,
          sessions: normalized.sessions,
          rules: normalized.rules,
          commitments: normalized.commitments,
          projects: normalized.projects,
        })
      } catch (e) {
        setError(SAVE_ERROR)
        throw e
      }
      setTasks(normalized.tasks)
      setCategories(normalized.categories)
      setEvents(normalized.events)
      setSessions(normalized.sessions)
      setRules(normalized.rules)
      setCommitments(normalized.commitments)
      setProjects(normalized.projects)
      setSaved(normalized.settings)
      return normalized
    }

    return {
      tasks, categories, events, sessions, rules, commitments, projects, settings, rawSettings: saved, error,
      exportData: () => ({ tasks, categories, events, sessions, rules, commitments, projects, settings: saved }),
      replaceAll: replaceData,
      mergeIn: (data): Promise<Snapshot> => {
        const merged = mergeSnapshots({ tasks, categories, events, sessions, rules, commitments, projects, settings: saved }, data)
        return replaceData(merged)
      },
      addTask: (input) => {
        const t: Task = { ...input, subtasks: input.subtasks ?? [], id: uid(), status: 'open', createdAt: new Date().toISOString() }
        setTasks((all) => [...all, t]); save(put('tasks', t)); record(t.id, 'created')
      },
      updateTask: (id, patch) => {
        const t = find(id); if (!t) return
        commit({ ...t, ...patch })
        if ('scheduledDate' in patch && patch.scheduledDate !== t.scheduledDate) record(id, 'rescheduled', { fromDate: t.scheduledDate, toDate: patch.scheduledDate })
      },
      moveTask: (id, toDate, kind) => {
        const t = find(id); if (!t) return
        commit({ ...t, scheduledDate: toDate, order: undefined, subtasks: kind === 'postponed' ? resetSteps(t) : t.subtasks }); record(id, kind, { fromDate: t.scheduledDate, toDate })
      },
      toggleDone: (id) => {
        const t = find(id); if (!t || t.status === 'removed') return
        const done = t.status !== 'done'
        if (done && t.scheduledDate && t.scheduledDate > toISO(new Date())) return // upcoming tasks can't be completed early
        commit({ ...t, status: done ? 'done' : 'open', completedAt: done ? new Date().toISOString() : undefined })
        record(id, done ? 'completed' : 'reopened')
      },
      removeTask: (id) => { const t = find(id); if (t) { commit({ ...t, status: 'removed' }); record(id, 'removed') } },
      restoreTask: (id) => { const t = find(id); if (t) { commit({ ...t, status: 'open', completedAt: undefined, subtasks: resetSteps(t) }); record(id, 'restored') } },
      // Undo a Restart: the task goes back to its original day, so it can be completed today again.
      cancelRestart: (id) => {
        const t = find(id); if (!t || !t.restartedFrom) return
        commit({ ...t, scheduledDate: t.restartedFrom, restartedFrom: undefined, order: undefined })
        record(id, 'rescheduled', { fromDate: t.scheduledDate, toDate: t.restartedFrom })
      },
      // Applies a whole Restart plan at once. Tasks are never deleted: moves and removals are written to the history log.
      applyRestart: (decisions) => {
        const today = toISO(new Date())
        const byDate = new Map<string, string[]>()
        for (const d of decisions) if (d.action === 'move' && d.date) byDate.set(d.date, [...(byDate.get(d.date) ?? []), d.id])
        for (const [date, ids] of byDate) {
          const moving = ids.map(find).filter((t): t is Task => !!t)
          const staying = tasksRef.current.filter((x) => x.scheduledDate === date && x.status !== 'removed' && !ids.includes(x.id)).sort(compareInDay)
          ;[...staying, ...moving].forEach((x, i) => {
            const moved = x.scheduledDate !== date
            // Moved to a later day: remember where it came from so the Restart can be cancelled.
            if (moved || x.order !== i) commit({ ...x, order: i, scheduledDate: date, ...(moved ? { restartedFrom: date > today ? x.restartedFrom ?? x.scheduledDate : undefined } : {}) })
            if (moved) record(x.id, 'rescheduled', { fromDate: x.scheduledDate, toDate: date })
          })
        }
        for (const d of decisions) {
          const t = find(d.id); if (!t) continue
          if (d.action === 'later') { commit({ ...t, scheduledDate: undefined, order: undefined, restartedFrom: undefined }); record(t.id, 'rescheduled', { fromDate: t.scheduledDate, toDate: undefined }) }
          if (d.action === 'remove') { commit({ ...t, status: 'removed' }); record(t.id, 'removed') }
        }
      },
      // One action for both "reorder inside a day" and "move to another day", so the two writes can't overwrite each other.
      placeTask: (id, date, beforeId) => {
        const t = find(id); if (!t) return
        const rest = tasksRef.current.filter((x) => x.scheduledDate === date && x.status !== 'removed' && x.id !== id).sort(compareInDay)
        const at = beforeId ? rest.findIndex((x) => x.id === beforeId) : -1
        rest.splice(at < 0 ? rest.length : at, 0, t)
        rest.forEach((x, i) => { if (x.order !== i || x.scheduledDate !== date) commit({ ...x, order: i, scheduledDate: date }) })
        if (t.scheduledDate !== date) record(id, 'rescheduled', { fromDate: t.scheduledDate, toDate: date })
      },
      addProject: (input) => { const p: Project = { ...input, id: uid(), createdAt: new Date().toISOString() }; setProjects((x) => [...x, p]); save(put('projects', p)) },
      updateProject: (id, patch) => setProjects((all) => all.map((p) => {
        if (p.id !== id) return p
        const next = { ...p, ...patch }; save(put('projects', next)); return next
      })),
      deleteProject: (id) => { // its tasks stay, just no longer in a project
        tasksRef.current.filter((t) => t.projectId === id).forEach((t) => commit({ ...t, projectId: undefined }))
        setProjects((x) => x.filter((p) => p.id !== id)); save(remove('projects', id))
      },
      addRule: (input) => { const r: RecurringRule = { ...input, id: uid() }; setRules((x) => [...x, r]); save(put('rules', r)) },
      updateRule: (id, patch) => {
        const old = rulesRef.current.find((r) => r.id === id); if (!old) return
        const next = { ...old, ...patch }
        setRules((all) => all.map((r) => (r.id === id ? next : r))); save(put('rules', next))
        const today = toISO(new Date())
        // Future open days follow the new rule. A field you edited on one day by hand is left alone.
        tasksRef.current.filter((t) => t.ruleId === id && t.status === 'open' && (t.ruleDate ?? '') >= today).forEach((t) => {
          const d = t.ruleDate!
          const keep = next.active && next.weekdays.includes(dayIndexOf(parseISO(d))) && d >= next.startDate && (!next.endDate || d <= next.endDate)
          if (!keep) purge(t.id)
          else commit({ ...t,
            title: t.title === old.title ? next.title : t.title, categoryId: t.categoryId === old.categoryId ? next.categoryId : t.categoryId,
            priority: t.priority === old.priority ? next.priority : t.priority, estimateMin: t.estimateMin === old.estimateMin ? next.estimateMin : t.estimateMin })
        })
      },
      deleteRule: (id) => {
        const today = toISO(new Date())
        tasksRef.current.filter((t) => t.ruleId === id && t.status === 'open' && (t.ruleDate ?? '') >= today).forEach((t) => purge(t.id))
        setRules((x) => x.filter((r) => r.id !== id)); save(remove('rules', id)) // past and completed tasks stay
      },
      addCommitment: (input) => { const c: Commitment = { ...input, id: uid() }; setCommitments((x) => [...x, c]); save(put('commitments', c)) },
      updateCommitment: (id, patch) => setCommitments((all) => all.map((c) => {
        if (c.id !== id) return c
        const next = { ...c, ...patch }; save(put('commitments', next)); return next
      })),
      deleteCommitment: (id) => { setCommitments((x) => x.filter((c) => c.id !== id)); save(remove('commitments', id)) },
      addSession: (s) => {
        const rec: FocusSession = { ...s, id: uid() }
        setSessions((x) => [...x, rec]); save(put('sessions', rec))
      },
      addCategory: (name, color) => {
        const n = name.trim(); if (!n) return
        const c: Category = { id: uid(), name: n, color }
        setCategories((x) => [...x, c]); save(put('categories', c))
      },
      updateCategory: (id, patch) => {
        setCategories((all) => all.map((c) => {
          if (c.id !== id) return c
          const next = { ...c, ...patch }; save(put('categories', next)); return next
        }))
      },
      deleteCategory: (id) => {
        if (id === 'other') return // fallback category stays
        tasksRef.current.filter((t) => t.categoryId === id).forEach((t) => commit({ ...t, categoryId: 'other' }))
        setCategories((x) => x.filter((c) => c.id !== id)); save(remove('categories', id))
      },
      updateSettings: (patch) => setSaved((s) => ({ ...s, ...patch })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, categories, events, sessions, rules, commitments, projects, saved, error])

  return <Ctx.Provider value={value}>{ready ? children : <p className="p-8 text-muted">Loading…</p>}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore must be used inside <StoreProvider>')
  return s
}
