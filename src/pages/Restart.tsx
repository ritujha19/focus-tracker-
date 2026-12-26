import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { dayIndexOf, formatMinutes, parseISO, toISO } from '../lib/date'
import { availableMin, commitmentsOn, plannedMin } from '../lib/planner'
import { suggestPlan, urgency, type Suggestion } from '../lib/restart'
import { Button, Card } from '../components/ui'
import DatePicker from '../components/DatePicker'
import TaskEditor from '../components/TaskEditor'
import type { Task } from '../types'

const short = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const NOTE: Record<NonNullable<Suggestion['flag']>, string> = {
  repeat: 'This task repeats, and the next one is already planned. Removing this one keeps your week light.',
  afterDeadline: 'The earliest day with free time is after the deadline.',
  tight: 'This is longer than the free time on any day, so this is the day with the most room.',
  noSpace: 'No free time in the next 14 days. It can wait without a date.',
}

function RestartCard({ task, suggestion, today, freeText, moves, onSave, onLater, onRemove, onDone, onOpen }: {
  task: Task; suggestion?: Suggestion; today: string; freeText: (date: string) => string; moves: number
  onSave: (date: string) => void; onLater: () => void; onRemove: () => void; onDone: () => void; onOpen: () => void
}) {
  const [picked, setPicked] = useState<string | null>(null) // null = still using the suggestion
  const date = picked ?? suggestion?.date ?? today
  const usingSuggestion = picked === null
  return (
    <li className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <button onClick={onOpen} className="min-h-[44px] w-full text-left" aria-label={`Open ${task.title}`}>
        <span className="block font-bold sm:text-lg">{task.title}</span>
        <span className="mt-1 block text-xs text-muted capitalize">
          {task.priority} priority · {formatMinutes(task.estimateMin)}{task.deadline ? ` · Due ${short(task.deadline)}` : ''}
          {task.scheduledDate ? ` · Was planned ${short(task.scheduledDate)}` : ''}{moves ? ` · moved ${moves} time${moves === 1 ? '' : 's'}` : ''}
        </span>
      </button>
      <div className="mt-4 rounded-xl bg-bg/70 p-3 sm:p-4">
        <DatePicker label={usingSuggestion && suggestion?.date ? 'New day (suggested for you)' : 'New day'} value={date} min={today} onChange={(v) => v && setPicked(v)} />
        <p className="mt-2 text-xs text-muted">{freeText(date)}</p>
        {usingSuggestion && suggestion?.flag && <p className="mt-1 text-xs text-muted">{NOTE[suggestion.flag]}</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <Button onClick={() => onSave(date)}>Save for {short(date)}</Button>
        <Button variant="ghost" onClick={onLater}>No date for now</Button>
        <Button variant="ghost" onClick={onDone}>I already did this</Button>
        <Button variant="ghost" onClick={onRemove}>Remove</Button>
      </div>
    </li>
  )
}

export default function Restart() {
  const { tasks, events, commitments, settings, applyRestart, cancelRestart, toggleDone } = useStore()
  const today = toISO(useNow())
  const [incToday, setIncToday] = useState(false)
  const [incUndated, setIncUndated] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const candidates = useMemo(() => tasks.filter((t) => t.status === 'open' && ((t.scheduledDate && t.scheduledDate < today) || (incToday && t.scheduledDate === today) || (incUndated && !t.scheduledDate))), [tasks, today, incToday, incUndated])
  const ordered = useMemo(() => [...candidates].sort(urgency), [candidates])
  const plan = useMemo(() => new Map(suggestPlan(candidates, tasks, { workHours: settings.workHours, commitments, start: today, today, days: 14 }).map((s) => [s.taskId, s])), [candidates, tasks, settings.workHours, commitments, today])
  const waiting = tasks.filter((t) => t.status === 'open' && t.restartedFrom && t.scheduledDate && t.scheduledDate > today).sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!))

  const freeText = (id: string, estimate: number) => (date: string) => {
    const wd = dayIndexOf(parseISO(date))
    const avail = availableMin(settings.workHours[wd], commitmentsOn(commitments, wd))
    if (avail === 0) return 'Not a working day. You can still save it.'
    const free = Math.max(0, avail - plannedMin(tasks.filter((t) => t.scheduledDate === date && t.status !== 'removed' && t.id !== id)))
    return free >= estimate ? `${formatMinutes(free)} free on that day.` : free > 0 ? `Only ${formatMinutes(free)} free on that day. You can still save it.` : 'That day is already full. You can still save it.'
  }

  const save = (t: Task, date: string) => {
    applyRestart([{ id: t.id, action: 'move', date }])
    setMessage(date === today ? `"${t.title}" is planned for today.` : `Saved. "${t.title}" is now planned for ${short(date)}. It shows under Upcoming and can be marked done on that day.`)
  }
  const saveAll = () => {
    applyRestart(ordered.map((t) => ({ id: t.id, action: plan.get(t.id)?.action ?? 'later', date: plan.get(t.id)?.date })))
    setMessage(`Saved ${ordered.length} task${ordered.length === 1 ? '' : 's'} with the suggested days.`)
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Restart</h1>
        <p className="max-w-2xl text-sm leading-6 text-muted">Some tasks were not finished. That is normal. Choose a new day for each one.</p>
      </header>

      <Card title="How it works">
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted">
          <li>Each unfinished task has a new day suggested, based on your free time. Change it if you like.</li>
          <li>Press <strong className="text-ink">Save</strong> on a task to move it to that day.</li>
          <li>Saved tasks show under <strong className="text-ink">Upcoming</strong>. They can be marked done on their day, not before.</li>
          <li>Changed your mind? Use <strong className="text-ink">Cancel restart</strong> below to bring a task back.</li>
        </ol>
      </Card>

      {message && <div role="status" className="rounded-2xl border border-line bg-surface p-4 text-sm">{message} <Link to="/schedule" className="font-semibold text-accent underline">See your schedule</Link></div>}

      <section aria-label="Unfinished tasks" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Unfinished tasks <span className="ml-1 rounded-full bg-surface px-2.5 py-1 text-sm text-muted">{candidates.length}</span></h2>
          {candidates.length > 1 && <Button variant="ghost" onClick={saveAll}>Save all suggested days</Button>}
        </div>
        <details className="text-sm">
          <summary className="min-h-[44px] cursor-pointer py-3 font-semibold text-muted">More options</summary>
          <div className="flex flex-col gap-1">
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={incToday} onChange={(e) => setIncToday(e.target.checked)} /> Also include today's tasks I have not done</label>
            <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={incUndated} onChange={(e) => setIncUndated(e.target.checked)} /> Also include tasks with no date</label>
          </div>
        </details>

        {ordered.length === 0 ? (
          <Card><p className="py-4 text-center font-semibold">You are all caught up.</p><p className="pb-2 text-center text-sm text-muted">Unfinished tasks from earlier days will appear here.</p></Card>
        ) : (
          <ul className="space-y-3">
            {ordered.map((t) => (
              <RestartCard key={t.id} task={t} suggestion={plan.get(t.id)} today={today} freeText={freeText(t.id, t.estimateMin)}
                moves={events.filter((e) => e.taskId === t.id && (e.type === 'postponed' || e.type === 'rescheduled')).length}
                onSave={(d) => save(t, d)} onOpen={() => setEditingId(t.id)}
                onLater={() => { applyRestart([{ id: t.id, action: 'later' }]); setMessage(`"${t.title}" has no date for now. Find it in My Tasks.`) }}
                onRemove={() => { applyRestart([{ id: t.id, action: 'remove' }]); setMessage(`"${t.title}" was removed. It stays in your history.`) }}
                onDone={() => { toggleDone(t.id); setMessage(`"${t.title}" is marked done.`) }} />
            ))}
          </ul>
        )}
      </section>

      {waiting.length > 0 && (
        <section aria-label="Rescheduled tasks" className="space-y-3">
          <h2 className="font-bold">Rescheduled for later ({waiting.length})</h2>
          <p className="text-sm text-muted">These are waiting for their new day and cannot be marked done early. Cancel the restart to bring one back so you can do it today.</p>
          <ul className="space-y-2">
            {waiting.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
                <div className="min-w-0"><p className="truncate font-semibold">{t.title}</p><p className="text-xs text-muted">Planned for {short(t.scheduledDate!)} · was {short(t.restartedFrom!)}</p></div>
                <Button variant="ghost" onClick={() => { cancelRestart(t.id); setMessage(`Restart cancelled. "${t.title}" is back on ${short(t.restartedFrom!)}.`) }}>Cancel restart</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editingId && <TaskEditor key={editingId} taskId={editingId} onClose={() => setEditingId(null)} />}
    </div>
  )
}
