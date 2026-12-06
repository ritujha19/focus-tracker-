import type { Task } from '../types'
import { CATEGORIES } from '../data/schedule'
import { formatClock } from '../lib/date'
import type { TimerEntry } from '../hooks/useTimers'

interface Props {
  task: Task | null
  entry: TimerEntry | null
  soundOn: boolean
  onToggleSound: () => void
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onExtend: (min: number) => void
  onComplete: () => void
  onSkip: () => void
  ringing: boolean
  onSilence: () => void
}

const base = 'min-h-[44px] rounded-xl px-4 text-sm font-semibold transition-colors'
const primary = `${base} bg-teal-600 text-white hover:bg-teal-700`
const secondary = `${base} bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700`

export default function TimerPanel(p: Props) {
  const { task, entry } = p
  if (!task || !entry) {
    return (
      <section className="rounded-3xl border-2 border-dashed border-slate-300 p-5 text-slate-500 dark:border-slate-700 dark:text-slate-400" aria-label="Timer">
        <p className="font-semibold">No timer loaded</p>
        <p className="text-sm">Press Timer on any task to load its duration.</p>
      </section>
    )
  }

  const running = entry.endAt !== null
  const paused = !running && !entry.finished && entry.remainingSec < entry.totalSec
  const pct = entry.totalSec === 0 ? 0 : Math.min(100, (1 - entry.remainingSec / entry.totalSec) * 100)
  const cat = CATEGORIES[task.category]
  const status = entry.finished ? "Time's up" : running ? 'Running' : paused ? 'Paused' : 'Ready'

  return (
    <section className="rounded-3xl bg-slate-900 p-5 text-white shadow-sm dark:bg-slate-800" aria-label="Timer">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-300">{status}</p>
          <h2 className="truncate text-lg font-extrabold">{task.title}</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <span className={`h-2 w-2 rounded-full ${cat.dot}`} /> {cat.label}
          </span>
        </div>
        <button onClick={p.onToggleSound} aria-pressed={p.soundOn} className="min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold text-slate-200 hover:bg-white/10">
          Sound {p.soundOn ? 'on' : 'off'}
        </button>
      </div>

      <p role="timer" aria-live="off" className="my-4 text-center text-5xl font-extrabold tabular-nums tracking-tight sm:text-7xl">
        {formatClock(entry.remainingSec)}
      </p>

      <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-teal-400 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      {entry.finished && (
        <div className="mt-4 rounded-2xl bg-teal-500/20 p-4" role="alert">
          <p className="font-extrabold">Time's up. Did you finish?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.ringing && <button onClick={p.onSilence} className={`${base} bg-white text-slate-900 hover:bg-slate-100`}>Stop alarm</button>}
            <button onClick={p.onComplete} className={primary}>Mark completed</button>
            <button onClick={() => p.onExtend(5)} className={secondary}>+5 min</button>
            <button onClick={() => p.onExtend(10)} className={secondary}>+10 min</button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!entry.finished && (running
          ? <button onClick={p.onPause} className={primary}>Pause</button>
          : <button onClick={p.onStart} className={primary}>{paused ? 'Resume' : 'Start'}</button>)}
        <button onClick={p.onReset} className={secondary}>Reset</button>
        {!entry.finished && <button onClick={() => p.onExtend(5)} className={secondary}>+5 min</button>}
        {!entry.finished && <button onClick={p.onComplete} className={secondary}>Mark completed</button>}
        <button onClick={p.onSkip} className={secondary}>Skip task</button>
      </div>
    </section>
  )
}
