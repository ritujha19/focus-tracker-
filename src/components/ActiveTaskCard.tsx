import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { useTimer } from '../timer'
import { formatClock } from '../lib/date'
import { Button, Card } from './ui'

export default function ActiveTaskCard() {
  const { timer, status, start } = useTimer()
  const { tasks } = useStore()
  const link = <Link to="/focus" className="inline-flex min-h-[44px] items-center rounded-xl border border-line px-4 text-sm font-semibold transition-colors hover:bg-bg">Open Focus Room</Link>
  if (!timer) {
    return <Card title="Focus" className="space-y-3">
      <div>
        <p className="font-semibold">Ready when you are</p>
        <p className="mt-1 text-sm text-muted">Choose a task or start a quick session.</p>
      </div>
      {link}
    </Card>
  }
  const task = tasks.find((t) => t.id === timer.taskId)
  const label = timer.kind === 'focus' ? task?.title ?? 'Quick focus' : timer.kind === 'shortBreak' ? 'Short break' : 'Long break'
  const statusLabel = status === 'finished' ? "Time's up" : status === 'running' ? 'In progress' : status === 'paused' ? 'Paused' : 'Ready to start'
  const canStart = status === 'ready' || status === 'paused'
  return (
    <Card title="Focus" className="overflow-hidden border-accent/30">
      <div className="-mx-4 -mt-1 mb-4 rounded-xl bg-accent/10 p-4 sm:-mx-5 sm:p-5">
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">
          <span className={`h-1.5 w-1.5 rounded-full bg-current ${status === 'running' ? 'animate-pulse' : ''}`} />
          {statusLabel}
        </p>
        <p className="line-clamp-2 text-lg font-extrabold leading-snug">{label}</p>
        <p className="mt-2 text-4xl font-extrabold tabular-nums tracking-tight" role="timer" aria-live="off">{formatClock(timer.remainingSec)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {canStart ? <Button onClick={start}>{status === 'paused' ? 'Resume focus' : 'Start focus'}</Button> : link}
        {canStart && link}
      </div>
    </Card>
  )
}
