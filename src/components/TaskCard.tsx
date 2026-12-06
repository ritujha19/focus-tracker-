import { useState } from 'react'
import type { CategoryId, Task } from '../types'
import type { TimerStatus } from '../hooks/useTimers'
import type { EditActions } from '../hooks/useData'
import { CATEGORIES, DAY_NAMES } from '../data/schedule'
import { dayIndexOf, formatMinutes, parseISO } from '../lib/date'

interface Props {
  task: Task
  done: boolean
  skipped: boolean
  timerStatus: TimerStatus
  onToggle: (id: string) => void
  onTimer: (id: string) => void
  edit?: EditActions // omitted on read-only lists
}

const TIMER_LABEL: Record<TimerStatus, string> = { idle: 'Timer', running: 'Running', paused: 'Paused', finished: "Time's up" }
const field = 'min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950'
const btn = 'min-h-[44px] rounded-xl px-3 text-sm font-semibold bg-slate-200 text-slate-800 hover:bg-slate-300 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'

function Editor({ task, edit, onClose }: { task: Task; edit: EditActions; onClose: () => void }) {
  const [title, setTitle] = useState(task.title)
  const [mins, setMins] = useState(task.durationMin === null ? '' : String(task.durationMin))
  const [cat, setCat] = useState<CategoryId>(task.category)
  const [note, setNote] = useState(task.note ?? '')
  const dayName = DAY_NAMES[dayIndexOf(parseISO(task.id.split('|')[0]))]

  const save = () => {
    const t = title.trim()
    if (!t) return
    const n = parseInt(mins, 10)
    edit.save(task.id, { title: t, category: cat, durationMin: n > 0 ? n : null }, note.trim())
    onClose()
  }

  return (
    <div className="mt-3 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Task name" className={field} />
      <div className="grid grid-cols-2 gap-3">
        <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} placeholder="Minutes (blank = untimed)" aria-label="Duration in minutes" className={field} />
        <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId)} aria-label="Category" className={field}>
          {Object.entries(CATEGORIES).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
        </select>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes for this day" aria-label="Notes" rows={2} className={`${field} py-2`} />
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {task.oneTime ? 'One-time task: only on this date.' : `Name, duration and category changes apply to every ${dayName}. Notes are for this date only.`}
      </p>
      <div className="flex flex-wrap gap-2">
        <button onClick={save} className="min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700">Save</button>
        <button onClick={() => { edit.postpone(task.id) }} className={btn}>Postpone to tomorrow</button>
        <button onClick={() => edit.move(task.id, -1)} disabled={!edit.canMove(task.id, -1)} aria-label="Move up" className={btn}>↑</button>
        <button onClick={() => edit.move(task.id, 1)} disabled={!edit.canMove(task.id, 1)} aria-label="Move down" className={btn}>↓</button>
        <button onClick={() => window.confirm(`Delete "${task.title}"?${task.oneTime ? '' : ` It will be removed from every ${dayName}.`}`) && edit.remove(task.id)}
          className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950">Delete</button>
        <button onClick={onClose} className={btn}>Cancel</button>
      </div>
    </div>
  )
}

export default function TaskCard({ task, done, skipped, timerStatus, onToggle, onTimer, edit }: Props) {
  const [open, setOpen] = useState(false)
  const cat = CATEGORIES[task.category]
  const label = skipped ? `Undo skip: ${task.title}` : `${done ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`
  return (
    <li className="rounded-2xl bg-white p-3 shadow-sm transition-colors dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap">
        <button
          onClick={() => onToggle(task.id)}
          aria-pressed={done}
          aria-label={label}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            done ? 'border-teal-600 bg-teal-600 text-white' : skipped ? 'border-dashed border-slate-400 text-slate-400' : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {done && <path d="M5 13l4 4L19 7" />}
            {skipped && !done && <path d="M5 12h14M13 6l6 6-6 6" strokeWidth="2" />}
          </svg>
        </button>
        <div className="min-w-[9rem] flex-1">
          <p className={`truncate font-semibold ${done || skipped ? 'text-slate-400' : ''} ${done ? 'line-through' : ''}`}>{task.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold ${cat.chip}`}>
              <span className={`h-2 w-2 rounded-full ${cat.dot}`} /> {cat.label}
            </span>
            <span className="text-slate-500 dark:text-slate-400">{formatMinutes(task.durationMin)}</span>
            {task.oneTime && <span className="font-semibold text-slate-500 dark:text-slate-400">One-time</span>}
            {skipped && <span className="font-semibold text-slate-500 dark:text-slate-400">Skipped</span>}
          </div>
          {task.note && <p className="mt-1 truncate text-xs italic text-slate-500 dark:text-slate-400">{task.note}</p>}
        </div>
        {task.durationMin !== null && (
          <button
            onClick={() => onTimer(task.id)}
            aria-label={`Open timer for ${task.title}`}
            className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
              timerStatus === 'running' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {TIMER_LABEL[timerStatus]}
          </button>
        )}
        {edit && (
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Edit ${task.title}`}
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            Edit
          </button>
        )}
      </div>
      {edit && open && <Editor task={task} edit={edit} onClose={() => setOpen(false)} />}
    </li>
  )
}
