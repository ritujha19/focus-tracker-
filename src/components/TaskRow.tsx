import type { LiHTMLAttributes, ReactNode } from 'react'
import { Check, Play } from 'lucide-react'
import type { Category, Priority, Task } from '../types'
import { formatMinutes, parseISO, toISO } from '../lib/date'
import { useStore } from '../store'

const PRIORITY_STYLE: Record<Priority, string> = {
  low: 'bg-line text-muted',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  high: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
}
const short = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

interface Props { task: Task; category?: Category; onToggle: (id: string) => void; onOpen?: (id: string) => void; onFocus?: (id: string) => void; hint?: string; liProps?: LiHTMLAttributes<HTMLLIElement>; actions?: ReactNode }

export default function TaskRow({ task, category, onToggle, onOpen, onFocus, hint, liProps, actions }: Props) {
  const done = task.status === 'done'
  const removed = task.status === 'removed'
  const locked = task.status === 'open' && !!task.scheduledDate && task.scheduledDate > toISO(new Date()) // upcoming: not due yet
  const project = useStore().projects.find((p) => p.id === task.projectId)
  const steps = task.subtasks.length
  const dueSoon = task.deadline && task.status === 'open' && task.deadline < toISO(new Date())

  const body = (
    <>
      <span className={`block truncate font-semibold ${done || removed ? 'text-muted' : ''} ${done ? 'line-through' : ''}`}>{task.title}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {hint && <span className="font-semibold text-ink">{hint}</span>}
        {category && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: category.color }} /> {category.name}
          </span>
        )}
        {task.restartedFrom && locked && <span className="font-semibold text-ink">Rescheduled by Restart</span>}
        {project && <span className="font-semibold text-ink">{project.name}</span>}
        <span>{formatMinutes(task.estimateMin)}</span>
        <span className={`rounded-full px-2 py-0.5 font-semibold capitalize ${PRIORITY_STYLE[task.priority]}`}>{task.priority}</span>
        {task.deadline && <span className={dueSoon ? 'font-semibold text-rose-600 dark:text-rose-300' : ''}>Due {short(task.deadline)}</span>}
        {steps > 0 && <span>{task.subtasks.filter((s) => s.done).length}/{steps} steps</span>}
        {removed && <span className="font-semibold">Removed</span>}
      </span>
    </>
  )

  return (
    <li {...liProps} className="flex flex-wrap items-center gap-x-3 rounded-xl px-1 py-1.5">
      <button
        onClick={() => onToggle(task.id)}
        disabled={removed || locked}
        title={locked ? 'Available on the day it is planned' : undefined}
        aria-pressed={done}
        aria-label={locked ? `${task.title} is planned for ${short(task.scheduledDate!)}` : `${done ? 'Reopen' : 'Complete'}: ${task.title}`}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-40 ${done ? 'border-accent bg-accent text-accent-ink' : 'border-line hover:border-accent'}`}
      >
        {done && <Check size={18} strokeWidth={3} />}
      </button>
      {onOpen ? (
        <button type="button" onClick={() => onOpen(task.id)} aria-label={`Edit ${task.title}`} className="min-h-[44px] min-w-0 flex-1 rounded-lg text-left hover:bg-bg">{body}</button>
      ) : <div className="min-w-0 flex-1">{body}</div>}
      {onFocus && task.status === 'open' && !locked && (
        <button onClick={() => onFocus(task.id)} aria-label={`Focus on ${task.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-accent hover:bg-bg"><Play size={16} /></button>
      )}
      {actions}
    </li>
  )
}
