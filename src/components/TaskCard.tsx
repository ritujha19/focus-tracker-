import type { Task } from '../types'
import type { TimerStatus } from '../hooks/useTimers'
import { CATEGORIES } from '../data/schedule'
import { formatMinutes } from '../lib/date'

interface Props {
  task: Task
  done: boolean
  skipped: boolean
  timerStatus: TimerStatus
  onToggle: (id: string) => void
  onTimer: (id: string) => void
}

const TIMER_LABEL: Record<TimerStatus, string> = { idle: 'Timer', running: 'Running', paused: 'Paused', finished: "Time's up" }

export default function TaskCard({ task, done, skipped, timerStatus, onToggle, onTimer }: Props) {
  const cat = CATEGORIES[task.category]
  const label = skipped ? `Undo skip: ${task.title}` : `${done ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition-colors dark:bg-slate-900">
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
      <div className="min-w-0 flex-1">
        <p className={`truncate font-semibold ${done || skipped ? 'text-slate-400' : ''} ${done ? 'line-through' : ''}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold ${cat.chip}`}>
            <span className={`h-2 w-2 rounded-full ${cat.dot}`} /> {cat.label}
          </span>
          <span className="text-slate-500 dark:text-slate-400">{formatMinutes(task.durationMin)}</span>
          {skipped && <span className="font-semibold text-slate-500 dark:text-slate-400">Skipped</span>}
        </div>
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
    </li>
  )
}
