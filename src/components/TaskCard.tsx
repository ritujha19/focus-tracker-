import type { Task } from '../types'
import { CATEGORIES } from '../data/schedule'
import { formatMinutes } from '../lib/date'

interface Props {
  task: Task
  done: boolean
  onToggle: (id: string) => void
}

export default function TaskCard({ task, done, onToggle }: Props) {
  const cat = CATEGORIES[task.category]
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition-colors dark:bg-slate-900">
      <button
        onClick={() => onToggle(task.id)}
        aria-pressed={done}
        aria-label={`${done ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
          done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'
        }`}
      >
        {done && (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p className={`truncate font-semibold ${done ? 'text-slate-400 line-through' : ''}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold ${cat.chip}`}>
            <span className={`h-2 w-2 rounded-full ${cat.dot}`} /> {cat.label}
          </span>
          <span className="text-slate-500 dark:text-slate-400">{formatMinutes(task.durationMin)}</span>
        </div>
      </div>
    </li>
  )
}
