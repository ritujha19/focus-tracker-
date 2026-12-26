import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { Priority, Subtask, Task, TaskEvent } from '../types'
import { addDaysISO, parseISO, toISO } from '../lib/date'
import { Button, field } from './ui'
import DatePicker from './DatePicker'

const PRIORITIES: Priority[] = ['low', 'medium', 'high']
const day = (iso?: string) => (iso ? parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'no date')
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

function describe(e: TaskEvent): string {
  switch (e.type) {
    case 'postponed': return `Postponed from ${day(e.fromDate)} to ${day(e.toDate)}`
    case 'rescheduled': return `Moved from ${day(e.fromDate)} to ${day(e.toDate)}`
    default: return { created: 'Created', completed: 'Completed', reopened: 'Reopened', removed: 'Removed', restored: 'Restored' }[e.type]
  }
}

/** Mount it to open it; it unmounts (closes) through onClose. `key={taskId}` gives each task fresh form state. */
export default function TaskEditor({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const task = useStore().tasks.find((t) => t.id === taskId)
  useEffect(() => { if (!task) onClose() }, [task]) // eslint-disable-line react-hooks/exhaustive-deps
  return task ? <Form task={task} onClose={onClose} /> : null
}

function Form({ task, onClose }: { task: Task; onClose: () => void }) {
  const { categories, events, projects, updateTask, moveTask, toggleDone, removeTask, restoreTask } = useStore()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])

  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [categoryId, setCategoryId] = useState(task.categoryId)
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [mins, setMins] = useState(String(task.estimateMin))
  const [date, setDate] = useState(task.scheduledDate ?? '')
  const [deadline, setDeadline] = useState(task.deadline ?? '')
  const [projectId, setProjectId] = useState(task.projectId ?? '')
  const [subs, setSubs] = useState<Subtask[]>(task.subtasks)
  const [newSub, setNewSub] = useState('')
  const removed = task.status === 'removed'
  const history = events.filter((e) => e.taskId === task.id).slice().reverse()

  const addSub = () => {
    const t = newSub.trim()
    if (t) { setSubs((s) => [...s, { id: uid(), title: t, done: false }]); setNewSub('') }
  }
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(mins, 10)
    updateTask(task.id, {
      title: title.trim() || task.title, description: description.trim() || undefined, categoryId, priority,
      estimateMin: n > 0 ? n : task.estimateMin, scheduledDate: date || undefined, deadline: deadline || undefined, subtasks: subs, projectId: projectId || undefined,
    })
    onClose()
  }
  const postpone = () => {
    const base = task.scheduledDate && task.scheduledDate > toISO(new Date()) ? task.scheduledDate : toISO(new Date())
    moveTask(task.id, addDaysISO(base, 1), 'postponed')
    onClose()
  }
  const seg = (on: boolean) => `min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold capitalize ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`
  const quiet = 'min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm font-semibold hover:bg-bg'

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="te-title"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      <form onSubmit={save} className="space-y-4 p-5">
        <h2 id="te-title" className="text-lg font-extrabold">Edit task</h2>
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Task title" className={field} required />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Notes" aria-label="Notes" className={`${field} py-2`} />

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${field} mt-1`}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Estimate (min)
            <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} className={`${field} mt-1`} />
          </label>
        </div>
        <DatePicker label="Scheduled for" value={date} onChange={setDate} clearable />
        <DatePicker label="Deadline" value={deadline} onChange={setDeadline} clearable />

        {projects.length > 0 && (
          <label className="block text-sm">Project
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={`${field} mt-1`}>
              <option value="">No project</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        {task.ruleId && <p className="text-xs text-muted">This task repeats. Changes here affect this day only. Edit the repeat in My Schedule.</p>}
        <div>
          <p className="mb-1 text-sm">Priority</p>
          <div className="flex gap-2">{PRIORITIES.map((p) => <button type="button" key={p} aria-pressed={priority === p} onClick={() => setPriority(p)} className={seg(priority === p)}>{p}</button>)}</div>
        </div>

        <div>
          <p className="mb-1 text-sm">Subtasks</p>
          <ul className="space-y-1">
            {subs.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <input type="checkbox" checked={s.done} onChange={() => setSubs((x) => x.map((y) => (y.id === s.id ? { ...y, done: !y.done } : y)))} aria-label={`Done: ${s.title}`} className="h-5 w-5 accent-[rgb(var(--accent))]" />
                <span className={`flex-1 text-sm ${s.done ? 'text-muted line-through' : ''}`}>{s.title}</span>
                <button type="button" onClick={() => setSubs((x) => x.filter((y) => y.id !== s.id))} aria-label={`Delete subtask ${s.title}`} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-bg"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input value={newSub} onChange={(e) => setNewSub(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSub() } }} placeholder="Add a step" aria-label="New subtask" className={field} />
            <Button type="button" variant="ghost" onClick={addSub} aria-label="Add subtask"><Plus size={18} /></Button>
          </div>
        </div>

        {!removed && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={quiet} onClick={() => { toggleDone(task.id); onClose() }}>{task.status === 'done' ? 'Reopen' : 'Mark complete'}</button>
            {task.status === 'open' && <button type="button" className={quiet} onClick={postpone}>Postpone a day</button>}
          </div>
        )}

        {history.length > 0 && (
          <details className="text-sm">
            <summary className="min-h-[44px] cursor-pointer py-3 font-semibold">History</summary>
            <ul className="max-h-36 space-y-1 overflow-y-auto text-muted">
              {history.map((e) => <li key={e.id}>{describe(e)} <span className="text-xs">({new Date(e.at).toLocaleString()})</span></li>)}
            </ul>
          </details>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          {removed
            ? <Button type="button" variant="ghost" onClick={() => { restoreTask(task.id); onClose() }}>Restore task</Button>
            : <button type="button" onClick={() => { removeTask(task.id); onClose() }} className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-bg dark:text-rose-300">Remove</button>}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </div>
      </form>
    </dialog>
  )
}
