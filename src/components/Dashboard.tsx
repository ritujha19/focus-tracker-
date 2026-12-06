import type { DayIndex, Task } from '../types'
import { DAY_NAMES } from '../data/schedule'
import { formatLongDate, formatMinutes } from '../lib/date'
import type { ReactNode } from 'react'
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
}

const R = 52
const CIRC = 2 * Math.PI * R

export default function Dashboard({ now, todayIdx, selectedIdx, onSelectDay, schedule, doneIds, onToggle, onTimer, timerStatusOf, skippedIds, timerSlot, edit, onAdd }: Props) {
  const tasks = schedule[selectedIdx]
  const total = tasks.length
  const completed = tasks.filter((t) => doneIds.has(t.id)).length
  const remaining = tasks.filter((t) => !doneIds.has(t.id) && !skippedIds.has(t.id)).length
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
  const focusMin = tasks.reduce((sum, t) => sum + (t.durationMin ?? 0), 0)
  const isToday = selectedIdx === todayIdx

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

      <section aria-label="Tasks">
        <h2 className="mb-2 font-extrabold">{isToday ? "Today's tasks" : `${DAY_NAMES[selectedIdx]}'s tasks`}</h2>
        <ul className="space-y-2">
          {tasks.map((t) => <TaskCard key={t.id} task={t} done={doneIds.has(t.id)} skipped={skippedIds.has(t.id)} timerStatus={timerStatusOf(t.id)} onToggle={onToggle} onTimer={onTimer} edit={edit} />)}
        </ul>
      </section>

      <AddTaskForm dayName={DAY_NAMES[selectedIdx]} onAdd={onAdd} />
    </div>
  )
}
