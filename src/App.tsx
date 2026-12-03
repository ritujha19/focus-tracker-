import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayIndex, View } from './types'
import { DEFAULT_SCHEDULE } from './data/schedule'
import { dayIndexOf, formatClock } from './lib/date'
import { useTimers } from './hooks/useTimers'
import Nav from './components/Nav'
import Dashboard from './components/Dashboard'
import WeekView from './components/WeekView'
import TimerPanel from './components/TimerPanel'

/** Re-reads the clock every 30s so the app switches to the new day at midnight. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/** Immutable Set update: returns a new Set so React notices the change. */
const withItem = (s: Set<string>, id: string, on: boolean) => {
  const next = new Set(s)
  if (on) next.add(id)
  else next.delete(id)
  return next
}

export default function App() {
  const now = useNow()
  const todayIdx = dayIndexOf(now)

  const [view, setView] = useState<View>('dashboard')
  const [selectedIdx, setSelectedIdx] = useState<DayIndex>(todayIdx)
  // Stage 2: done/skipped are still in memory. Stage 3 persists them by date.
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set())
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set())
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('ft.sound') !== 'off')

  const allTasks = useMemo(() => Object.values(DEFAULT_SCHEDULE).flat(), [])
  const getTask = useCallback((id: string) => allTasks.find((t) => t.id === id), [allTasks])
  const timers = useTimers(getTask, soundOn)

  const activeTask = timers.selectedId ? getTask(timers.selectedId) ?? null : null
  const activeEntry = activeTask ? timers.entryOf(activeTask) : null

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => { localStorage.setItem('ft.sound', soundOn ? 'on' : 'off') }, [soundOn])

  // Show the running countdown in the browser tab title.
  const runningTask = timers.runningId ? getTask(timers.runningId) : undefined
  const runningSec = runningTask ? timers.entryOf(runningTask).remainingSec : null
  useEffect(() => {
    document.title = runningTask && runningSec !== null ? `${formatClock(runningSec)} · ${runningTask.title}` : 'Focus Tracker'
  }, [runningTask, runningSec])

  const toggle = (id: string) => {
    if (skippedIds.has(id)) return setSkippedIds((s) => withItem(s, id, false)) // undo skip
    setDoneIds((s) => withItem(s, id, !s.has(id)))
  }
  const complete = (id: string) => {
    setDoneIds((s) => withItem(s, id, true))
    setSkippedIds((s) => withItem(s, id, false))
    timers.dismiss(id)
  }
  const skip = (id: string) => {
    setSkippedIds((s) => withItem(s, id, true))
    setDoneIds((s) => withItem(s, id, false))
    timers.dismiss(id)
  }
  const openTimer = (id: string) => {
    timers.select(id)
    const day = (Object.keys(DEFAULT_SCHEDULE) as unknown as DayIndex[]).find((d) => DEFAULT_SCHEDULE[d].some((t) => t.id === id))
    if (day !== undefined) setSelectedIdx(Number(day) as DayIndex)
    setView('dashboard')
  }

  const timerSlot = (
    <TimerPanel
      task={activeTask}
      entry={activeEntry}
      soundOn={soundOn}
      onToggleSound={() => setSoundOn((v) => !v)}
      onStart={() => activeTask && timers.start(activeTask)}
      onPause={() => activeTask && timers.pause(activeTask.id)}
      onReset={() => activeTask && timers.reset(activeTask)}
      onExtend={(m) => activeTask && timers.extend(activeTask, m)}
      onComplete={() => activeTask && complete(activeTask.id)}
      onSkip={() => activeTask && skip(activeTask.id)}
    />
  )

  return (
    <div className="min-h-screen">
      <Nav view={view} onChange={setView} dark={dark} onToggleDark={() => setDark((d) => !d)} />
      <main className="mx-auto max-w-2xl px-4 pb-28 pt-6 md:ml-56 md:max-w-3xl md:px-8 md:pb-10 md:pt-10 lg:mx-auto lg:pl-56">
        {view === 'dashboard' ? (
          <Dashboard now={now} todayIdx={todayIdx} selectedIdx={selectedIdx} onSelectDay={setSelectedIdx}
            schedule={DEFAULT_SCHEDULE} doneIds={doneIds} skippedIds={skippedIds} onToggle={toggle}
            onTimer={openTimer} timerStatusOf={timers.statusOf} timerSlot={timerSlot} />
        ) : (
          <WeekView schedule={DEFAULT_SCHEDULE} todayIdx={todayIdx} doneIds={doneIds} skippedIds={skippedIds}
            onToggle={toggle} onTimer={openTimer} timerStatusOf={timers.statusOf} />
        )}
      </main>
    </div>
  )
}
