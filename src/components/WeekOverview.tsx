import type { FocusSession, Task } from '../types'
import { parseISO } from '../lib/date'
import { focusSecOn, fmtSec } from '../lib/sessionStats'
import { Card } from './ui'

export default function WeekOverview({ dates, tasks, sessions, todayISO }: { dates: string[]; tasks: Task[]; sessions: FocusSession[]; todayISO: string }) {
  return (
    <Card title="This week" className="space-y-3">
      <div className="space-y-3">
        {dates.map((d) => {
          const day = tasks.filter((t) => t.scheduledDate === d && t.status !== 'removed')
          const done = day.filter((t) => t.status === 'done').length
          const pct = day.length ? (done / day.length) * 100 : 0
          const isToday = d === todayISO
          const focusSec = focusSecOn(sessions, d)
          const focusLabel = focusSec ? fmtSec(focusSec) : '0 min'
          return (
            <div key={d} className={`grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-2 ${isToday ? 'bg-accent/10' : ''}`}
              aria-label={`${parseISO(d).toLocaleDateString(undefined, { weekday: 'long' })}: ${done} of ${day.length} done, ${focusLabel} focus`}>
              <span className={`text-sm font-bold ${isToday ? 'text-accent' : 'text-muted'}`}>{parseISO(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={Math.max(day.length, 1)} aria-label={`${done} of ${day.length} tasks complete`}>
                <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
              </div>
              <span className="min-w-[2.5rem] text-right text-xs font-semibold tabular-nums">{done}/{day.length}</span>
              <span className="col-start-2 text-xs text-muted">{focusLabel} focused</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
