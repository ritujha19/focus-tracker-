import { useEffect, useState } from 'react'
import { Maximize2, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react'
import { useStore } from '../store'
import { useTimer } from '../timer'
import { useNow } from '../lib/useNow'
import { formatClock, formatMinutes, toISO, weekDatesOf } from '../lib/date'
import { finishedOn, fmtSec, focusSecInDates, focusSecOn, startedOn } from '../lib/sessionStats'
import { Button, Card, StatCard, field } from '../components/ui'

const RANK = { high: 0, medium: 1, low: 2 }
const STATUS_TEXT = { ready: 'Ready', paused: 'Paused', finished: "Time's up", running: '', idle: '' }

function FocusOverlay({ onClose }: { onClose: () => void }) {
  const t = useTimer()
  const { tasks } = useStore()
  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => {}) // not available on iPhone: the overlay still works
    const onFs = () => { if (!document.fullscreenElement) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('fullscreenchange', onFs)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onFs)
      document.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!t.timer) onClose() }, [t.timer]) // eslint-disable-line react-hooks/exhaustive-deps
  const s = t.timer
  if (!s) return null
  const task = tasks.find((x) => x.id === s.taskId)
  const label = s.kind === 'focus' ? task?.title ?? 'Quick focus' : s.kind === 'shortBreak' ? 'Short break' : 'Long break'
  return (
    <div role="dialog" aria-modal="true" aria-label="Focus mode" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-bg p-6 text-center">
      <p className="max-w-xl text-xl font-bold">{label}</p>
      <p role="timer" aria-live="off" className="text-7xl font-extrabold tabular-nums sm:text-9xl">{formatClock(s.remainingSec)}</p>
      {t.status === 'finished' && <p className="font-semibold">Time's up</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {t.ringing && <Button variant="ghost" onClick={t.silence}>Stop alarm</Button>}
        {t.status === 'running' && <Button onClick={t.pause}><Pause size={18} /> Pause</Button>}
        {(t.status === 'ready' || t.status === 'paused') && <Button onClick={t.start}><Play size={18} /> {t.status === 'paused' ? 'Resume' : 'Start'}</Button>}
        <Button variant="ghost" onClick={onClose}><X size={18} /> Exit</Button>
      </div>
    </div>
  )
}

function TimerCard({ onFullscreen }: { onFullscreen: () => void }) {
  const t = useTimer()
  const { tasks, settings, updateSettings } = useStore()
  const s = t.timer!
  const task = tasks.find((x) => x.id === s.taskId)
  const [mins, setMins] = useState(String(Math.round(s.baseSec / 60)))
  const pct = s.totalSec ? Math.min(100, (1 - s.remainingSec / s.totalSec) * 100) : 0
  const isFocus = s.kind === 'focus'
  const label = isFocus ? task?.title ?? 'Quick focus' : s.kind === 'shortBreak' ? 'Short break' : 'Long break'
  const status = t.status === 'running' ? (isFocus ? 'Focusing' : 'On a break') : STATUS_TEXT[t.status]
  const canCompleteTask = isFocus && task?.status === 'open'

  return (
    <Card>
      <p className="text-sm text-muted">{status}</p>
      <h2 className="text-xl font-extrabold">{label}</h2>
      <p role="timer" aria-live="off" className="my-4 text-center text-6xl font-extrabold tabular-nums sm:text-7xl">{formatClock(s.remainingSec)}</p>
      <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      {t.status === 'ready' && (
        <div className="mt-4 flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">Minutes
            <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} onBlur={() => { const n = parseInt(mins, 10); if (n > 0) t.setMinutes(n); else setMins(String(Math.round(s.baseSec / 60))) }} className={`${field} w-24`} />
          </label>
        </div>
      )}

      {t.status === 'finished' && (
        <div className="mt-4 rounded-xl bg-bg p-4" role="alert">
          <p className="font-bold">{isFocus ? "Time's up. Did you finish?" : 'Break is over.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {t.ringing && <Button variant="ghost" onClick={t.silence}>Stop alarm</Button>}
            {canCompleteTask && <Button onClick={t.completeTask}>Mark task complete</Button>}
            <Button variant={canCompleteTask ? 'ghost' : 'primary'} onClick={t.endSession}>{settings.pomodoro ? t.nextLabel() : 'Complete session'}</Button>
            <Button variant="ghost" onClick={() => t.extend(5)}>+5 min</Button>
            <Button variant="ghost" onClick={() => t.extend(10)}>+10 min</Button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {t.status === 'running' && <Button onClick={t.pause}><Pause size={18} /> Pause</Button>}
        {(t.status === 'ready' || t.status === 'paused') && <Button onClick={t.start}><Play size={18} /> {t.status === 'paused' ? 'Resume' : 'Start'}</Button>}
        <Button variant="ghost" onClick={t.reset}><RotateCcw size={18} /> Reset</Button>
        {t.status !== 'finished' && <Button variant="ghost" onClick={() => t.extend(5)}>+5 min</Button>}
        <Button variant="ghost" onClick={t.skip}><SkipForward size={18} /> {isFocus ? 'Skip' : 'Skip break'}</Button>
        {t.status !== 'finished' && (s.startedAt || !isFocus) && <Button variant="ghost" onClick={t.endSession}>Complete session</Button>}
        {t.status !== 'finished' && canCompleteTask && <Button variant="ghost" onClick={t.completeTask}>Mark task complete</Button>}
        <Button variant="ghost" onClick={onFullscreen}><Maximize2 size={18} /> Full screen</Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-4 text-sm">
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={settings.pomodoro} onChange={(e) => updateSettings({ pomodoro: e.target.checked })} /> Pomodoro mode</label>
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={settings.soundOn} onChange={(e) => updateSettings({ soundOn: e.target.checked })} /> Sound</label>
      </div>
    </Card>
  )
}

export default function FocusRoom() {
  const t = useTimer()
  const { tasks, categories, sessions } = useStore()
  const now = useNow()
  const today = toISO(now)
  const [fs, setFs] = useState(false)
  const [quick, setQuick] = useState('25')

  const pick = tasks.filter((x) => x.status === 'open' && !(x.scheduledDate && x.scheduledDate > today))
    .sort((a, b) => Number(b.scheduledDate === today) - Number(a.scheduledDate === today) || RANK[a.priority] - RANK[b.priority]).slice(0, 8)

  const focus = sessions.filter((s) => s.kind === 'focus')
  const recent = [...focus].sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 6)

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Focus Room</h1>
        <p className="mt-1 text-sm text-muted">Settle into one thing at a time.</p>
      </header>

      {t.timer ? (
        <TimerCard key={`${t.timer.kind}-${t.timer.taskId}-${t.timer.baseSec}-${t.timer.startedAt ?? ''}`} onFullscreen={() => setFs(true)} />
      ) : (
        <Card title="Choose what to focus on">
          {pick.length === 0 ? <p className="text-sm text-muted">No open tasks. Add one in My Tasks, or start a quick session below.</p> : (
            <ul>
              {pick.map((x) => (
                <li key={x.id}>
                  <button onClick={() => t.loadTask(x)} className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-bg">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{x.title}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted"><span className="h-2 w-2 rounded-full" style={{ background: categories.find((c) => c.id === x.categoryId)?.color }} />{formatMinutes(x.estimateMin)}{x.scheduledDate === today && ' · today'}</span>
                    </span>
                    <Play size={16} className="shrink-0 text-accent" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-end gap-2 border-t border-line pt-4">
            <label className="text-sm">Quick focus (minutes)
              <input type="number" min={1} max={600} value={quick} onChange={(e) => setQuick(e.target.value)} className={`${field} mt-1 w-28`} />
            </label>
            <Button variant="ghost" onClick={() => t.loadQuick(parseInt(quick, 10) || 25)}>Load</Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Focus today" value={fmtSec(focusSecOn(sessions, today))} sub="time the timer ran" />
        <StatCard label="Sessions finished today" value={finishedOn(sessions, today)} sub={`${startedOn(sessions, today)} started`} />
        <StatCard label="Focus this week" value={fmtSec(focusSecInDates(sessions, weekDatesOf(now)))} />
        <StatCard label="All-time focus" value={fmtSec(focus.reduce((a, s) => a + s.actualSec, 0))} sub={`${focus.length} sessions`} />
      </div>

      <Card title="Recent sessions">
        {recent.length === 0 ? <p className="text-sm text-muted">No focus sessions yet. Finished and ended-early sessions both show up here.</p> : (
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{tasks.find((x) => x.id === s.taskId)?.title ?? 'Quick focus'}</span>
                  <span className="text-xs text-muted">{new Date(s.endedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </span>
                <span className="shrink-0 text-right">{fmtSec(s.actualSec)}<span className="block text-xs text-muted">{s.reachedZero ? 'Finished' : 'Ended early'}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {fs && <FocusOverlay onClose={() => setFs(false)} />}
    </div>
  )
}
