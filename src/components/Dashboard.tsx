import type { CategoryId, DayIndex, Task } from '../types'
import { CATEGORIES, DAY_NAMES } from '../data/schedule'
import { formatLongDate, formatMinutes } from '../lib/date'
import { useState, type ReactNode } from 'react'
import type { TimerStatus } from '../hooks/useTimers'
import type { EditActions, TaskInput } from '../hooks/useData'
import AddTaskForm from './AddTaskForm'
import TaskCard from './TaskCard'
import WeekStrip from './WeekStrip'

interface Props {
  now: Date
  todayIdx: DayIndex
  selectedIdx: DayIndex
  onSelectDay: (d: DayIndex) => void
  schedule: Record<DayIndex, Task[]>
  doneIds: Set<string>
  onToggle: (id: string) => void
  onTimer: (id: string) => void
  timerStatusOf: (id: string) => TimerStatus
  timerSlot: ReactNode
  skippedIds: Set<string>
  edit: EditActions
  onAdd: (input: TaskInput, repeat: boolean) => void
  busyCap?: number
  hiddenCount: number
  onBusy: (cap: number | null) => void
}

const R = 52
const CIRC = 2 * Math.PI * R

export default function Dashboard({ now, todayIdx, selectedIdx, onSelectDay, schedule, doneIds, onToggle, onTimer, timerStatusOf, skippedIds, timerSlot, edit, onAdd, busyCap, hiddenCount, onBusy }: Props) {
  const [cat, setCat] = useState<CategoryId | 'all'>('all')
  const [q, setQ] = useState('')
  const tasks = schedule[selectedIdx]
  const total = tasks.length
  const completed = tasks.filter((t) => doneIds.has(t.id)).length
  const remaining = tasks.filter((t) => !doneIds.has(t.id) && !skippedIds.has(t.id)).length
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
  const focusMin = tasks.reduce((sum, t) => sum + (t.durationMin ?? 0), 0)
  const isToday = selectedIdx === todayIdx
  const needle = q.trim().toLowerCase()
  const shown = tasks.filter((t) => (cat === 'all' || t.category === cat) && (!needle || t.title.toLowerCase().includes(needle)))
  const field = 'min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900'

  const stats: [string, string | number][] = [
    ['Total', total],
    ['Completed', completed],
    ['Remaining', remaining],
    ['Planned focus', formatMinutes(focusMin)],
  ]

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">{DAY_NAMES[selectedIdx]}</h1>
        <p className="text-slate-500 dark:text-slate-400">
          {isToday ? formatLongDate(now) : `Viewing ${DAY_NAMES[selectedIdx]}'s plan. Today is ${DAY_NAMES[todayIdx]}.`}
        </p>
      </header>

      {timerSlot}

      <section className="flex items-center gap-6 rounded-3xl bg-white p-5 shadow-sm dark:bg-slate-900" aria-label="Daily progress">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={`${percent}% complete`}>
            <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-slate-800" />
            <circle cx="60" cy="60" r={R} fill="none" strokeWidth="10" strokeLinecap="round"
              className="stroke-teal-600 transition-[stroke-dashoffset] duration-500"
              strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - percent / 100)} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-3xl font-extrabold">{percent}%</span>
        </div>
        <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 text-sm">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="text-lg font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Weekly overview">
        <h2 className="mb-2 font-extrabold">This week</h2>
        <WeekStrip schedule={schedule} doneIds={doneIds} todayIdx={todayIdx} selectedIdx={selectedIdx} onSelect={onSelectDay} />
      </section>

      <section aria-label="Busy-day mode" className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-sm dark:bg-slate-900">
        <button aria-pressed={!!busyCap} onClick={() => onBusy(busyCap ? null : 2)}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${busyCap ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100'}`}>
          Busy day: {busyCap ? 'on' : 'off'}
        </button>
        {busyCap ? (
          <label className="flex items-center gap-2 text-sm">
            Show first
            <select value={busyCap} onChange={(e) => onBusy(Number(e.target.value))} aria-label="Number of tasks to show" className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900">
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            tasks <span className="text-slate-500 dark:text-slate-400">({hiddenCount} hidden, not deleted)</span>
          </label>
        ) : <span className="text-sm text-slate-500 dark:text-slate-400">Shrink {DAY_NAMES[selectedIdx]}’s workload without touching your timetable.</span>}
      </section>

      <section aria-label="Tasks">
        <h2 className="mb-2 font-extrabold">{isToday ? "Today's tasks" : `${DAY_NAMES[selectedIdx]}'s tasks`}</h2>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className={field} />
          <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId | 'all')} aria-label="Filter by category" className={field}>
            <option value="all">All categories</option>
            {Object.entries(CATEGORIES).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
          </select>
        </div>
        <ul className="space-y-2">
          {shown.length === 0 && <li className="text-sm text-slate-500 dark:text-slate-400">{tasks.length === 0 ? 'Nothing planned. Add a task below.' : 'No tasks match your filter.'}</li>}
          {shown.map((t) => <TaskCard key={t.id} task={t} done={doneIds.has(t.id)} skipped={skippedIds.has(t.id)} timerStatus={timerStatusOf(t.id)} onToggle={onToggle} onTimer={onTimer} edit={edit} />)}
        </ul>
      </section>

      <AddTaskForm dayName={DAY_NAMES[selectedIdx]} onAdd={onAdd} />
    </div>
  )
}
