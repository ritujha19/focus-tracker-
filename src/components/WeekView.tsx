import type { DayIndex, Task } from '../types'
import { DAY_NAMES } from '../data/schedule'
import { formatMinutes } from '../lib/date'
import type { ReactNode } from 'react'
import type { TimerStatus } from '../hooks/useTimers'
import TaskCard from './TaskCard'

interface Props {
  schedule: Record<DayIndex, Task[]>
  todayIdx: DayIndex
  doneIds: Set<string>
  onToggle: (id: string) => void
  onTimer: (id: string) => void
  timerStatusOf: (id: string) => TimerStatus
  skippedIds: Set<string>
  footer: ReactNode
}

export default function WeekView({ schedule, todayIdx, doneIds, onToggle, onTimer, timerStatusOf, skippedIds, footer }: Props) {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Weekly timetable</h1>
      {DAY_NAMES.map((name, i) => {
        const idx = i as DayIndex
        const tasks = schedule[idx]
        const total = tasks.reduce((s, t) => s + (t.durationMin ?? 0), 0)
        return (
          <section key={name} aria-label={name}>
            <h2 className="mb-2 flex items-baseline gap-2 font-extrabold">
              {name}
              {idx === todayIdx && <span className="rounded-full bg-teal-600 px-2 py-0.5 text-xs text-white">Today</span>}
              <span className="ml-auto text-sm font-medium text-slate-500 dark:text-slate-400">{formatMinutes(total)}</span>
            </h2>
            <ul className="space-y-2">
              {tasks.map((t) => <TaskCard key={t.id} task={t} done={doneIds.has(t.id)} skipped={skippedIds.has(t.id)} timerStatus={timerStatusOf(t.id)} onToggle={onToggle} onTimer={onTimer} />)}
            </ul>
          </section>
        )
      })}
      {footer}
    </div>
  )
}
