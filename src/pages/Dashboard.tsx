import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { formatLong, formatMinutes, greetingFor, relativeDay, toISO, weekDatesOf } from '../lib/date'
import type { Priority, Task } from '../types'
import { Button, Card, StatCard } from '../components/ui'
import TaskRow from '../components/TaskRow'
import QuickAddDialog from '../components/QuickAddDialog'
import { compareInDay } from '../lib/planner'
import ActiveTaskCard from '../components/ActiveTaskCard'
import { useFocusLauncher } from '../timer'
import { focusSecOn } from '../lib/sessionStats'
import TaskEditor from '../components/TaskEditor'
import WeekOverview from '../components/WeekOverview'

const RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export default function Dashboard() {
  const { tasks, categories, settings, sessions, toggleDone } = useStore()
  const now = useNow()
  const today = toISO(now)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const live = tasks.filter((t) => t.status !== 'removed')
  const todays = live.filter((t) => t.scheduledDate === today)
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || compareInDay(a, b))
  const done = todays.filter((t) => t.status === 'done').length
  const open = todays.filter((t) => t.status === 'open')
  const pct = todays.length ? Math.round((done / todays.length) * 100) : 0
  const upcoming: Task[] = live.filter((t) => t.status === 'open' && t.scheduledDate && t.scheduledDate > today)
    .sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!) || RANK[a.priority] - RANK[b.priority]).slice(0, 5)
  const cat = (id: string) => categories.find((c) => c.id === id)
  const launch = useFocusLauncher()
  const earlier = live.filter((t) => t.status === 'open' && t.scheduledDate && t.scheduledDate < today).length
  const focusMin = Math.round(focusSecOn(sessions, today) / 60)

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{greetingFor(now)}{settings.name ? `, ${settings.name}` : ''}</h1>
          <p className="text-muted">{formatLong(now)}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/agent" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-bg"><Sparkles size={16} aria-hidden /> Task agent</Link>
          <Button onClick={() => setAdding(true)} className="hidden sm:inline-flex"><Plus size={18} aria-hidden /> Add task</Button>
        </div>
      </header>

      {earlier > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm"><span className="font-semibold">{earlier} task{earlier === 1 ? '' : 's'} from earlier.</span> <span className="text-muted">Want to plan {earlier === 1 ? 'it' : 'them'} again?</span></p>
          <Link to="/restart" className="inline-flex min-h-[44px] items-center rounded-xl border border-line px-4 text-sm font-semibold hover:bg-bg">Open Restart</Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Completion" value={`${pct}%`}
          sub={<div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>} />
        <StatCard label="Completed" value={`${done}/${todays.length}`} sub="tasks today" />
        <StatCard label="Remaining" value={open.length} sub={open.length ? `${formatMinutes(open.reduce((s, t) => s + t.estimateMin, 0))} to go` : 'Nothing left'} />
        <StatCard label="Planned time" value={formatMinutes(todays.reduce((s, t) => s + t.estimateMin, 0))} sub="estimated for today" />
        <StatCard label="Focus time" value={formatMinutes(focusMin)} sub="actual, from the timer" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,0.9fr)]">
        <div className="space-y-6">
          <Card title="Today’s tasks">
            {todays.length === 0 ? (
              <div className="py-6 text-center">
                <p className="font-semibold">Nothing planned for today</p>
                <p className="mb-4 text-sm text-muted">Add one small task to get started.</p>
                <Button onClick={() => setAdding(true)}><Plus size={18} aria-hidden /> Add a task</Button>
              </div>
            ) : (
              <>
                {open.length ? (
                  <ul className="divide-y divide-line/70">
                    {open.map((t) => <TaskRow key={t.id} task={t} category={cat(t.categoryId)} onToggle={toggleDone} onOpen={setEditingId} onFocus={launch} />)}
                  </ul>
                ) : <p className="py-3 text-sm font-semibold text-muted">Everything planned for today is complete.</p>}
                {done > 0 && (
                  <details className="mt-3 border-t border-line pt-3">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-muted marker:text-accent">
                      Completed today <span className="ml-1 rounded-full bg-bg px-2 py-0.5 tabular-nums">{done}</span>
                    </summary>
                    <ul className="mt-1 divide-y divide-line/70">
                      {todays.filter((t) => t.status === 'done').map((t) => (
                        <TaskRow key={t.id} task={t} category={cat(t.categoryId)} onToggle={toggleDone} onOpen={setEditingId} />
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </Card>
          <Card title="Upcoming">
            {upcoming.length === 0 ? <p className="text-sm text-muted">No upcoming tasks yet.</p> : (
              <ul>{upcoming.map((t) => <TaskRow key={t.id} task={t} category={cat(t.categoryId)} onToggle={toggleDone} onOpen={setEditingId} onFocus={launch} hint={relativeDay(t.scheduledDate!, today)} />)}</ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <ActiveTaskCard />
          <WeekOverview dates={weekDatesOf(now)} tasks={live} sessions={sessions} todayISO={today} />
        </div>
      </div>

      {/* Floating add button on phones (the header button is hidden there) */}
      <button onClick={() => setAdding(true)} aria-label="Add task"
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-10 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg sm:hidden">
        <Plus size={24} aria-hidden />
      </button>
      {editingId && <TaskEditor key={editingId} taskId={editingId} onClose={() => setEditingId(null)} />}
      <QuickAddDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
