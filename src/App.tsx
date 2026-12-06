import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayIndex, View } from './types'
import { dayIndexOf, formatClock, parseISO, toISO, weekDatesOf } from './lib/date'
import { splitId, useData } from './hooks/useData'
import { useTimers } from './hooks/useTimers'
import Nav from './components/Nav'
import Dashboard from './components/Dashboard'
import WeekView from './components/WeekView'
import TimerPanel from './components/TimerPanel'
import HackathonWorkspace from './components/HackathonWorkspace'
import Progress from './components/Progress'
import AlertSettings from './components/AlertSettings'

/** Re-reads the clock every 30s so the app switches to the new day at midnight. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

const dangerBtn = 'min-h-[44px] rounded-xl px-4 text-sm font-semibold bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'

export default function App() {
  const now = useNow()
  const todayIdx = dayIndexOf(now)
  const todayISO = toISO(now)
  const weekDates = useMemo(() => weekDatesOf(now), [todayISO]) // recompute only when the date changes
  const data = useData(weekDates)

  const [view, setView] = useState<View>('dashboard')
  const [selectedIdx, setSelectedIdx] = useState<DayIndex>(todayIdx)
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('ft.sound') !== 'off')

  // New day starts -> jump to that day's tasks automatically.
  useEffect(() => setSelectedIdx(todayIdx), [todayIdx])

  const getTask = useCallback((id: string) => Object.values(data.schedule).flat().find((t) => t.id === id), [data.schedule])
  const timers = useTimers(getTask, soundOn, data.logFocus)

  const activeTask = timers.selectedId ? getTask(timers.selectedId) ?? null : null
  const activeEntry = activeTask ? timers.entryOf(activeTask) : null

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => { localStorage.setItem('ft.sound', soundOn ? 'on' : 'off') }, [soundOn])

  const runningTask = timers.runningId ? getTask(timers.runningId) : undefined
  const runningSec = runningTask ? timers.entryOf(runningTask).remainingSec : null
  useEffect(() => {
    document.title = runningTask && runningSec !== null ? `${formatClock(runningSec)} · ${runningTask.title}` : 'Focus Tracker'
  }, [runningTask, runningSec])

  const { doneIds, skippedIds, setStatus } = data
  // Circle button: skipped -> undo skip, done -> mark incomplete, otherwise mark done.
  const toggle = (id: string) => setStatus(id, skippedIds.has(id) || doneIds.has(id) ? undefined : 'done')
  const complete = (id: string) => { setStatus(id, 'done'); timers.dismiss(id) }
  const skip = (id: string) => { setStatus(id, 'skipped'); timers.dismiss(id) }
  const openTimer = (id: string) => {
    timers.select(id)
    setSelectedIdx(dayIndexOf(parseISO(splitId(id).date)))
    setView('dashboard')
  }

  const resetAll = () => {
    if (!window.confirm('Delete ALL tasks, history, timers and hackathon data? This cannot be undone.')) return
    Object.keys(localStorage).filter((k) => k.startsWith('ft.')).forEach((k) => localStorage.removeItem(k))
    window.location.reload()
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
      ringing={timers.ringing}
      onSilence={timers.silence}
    />
  )

  const footer = (
    <>
    <AlertSettings soundOn={soundOn} onToggleSound={() => setSoundOn((v) => !v)} />
    <section aria-label="Data" className="space-y-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <h2 className="font-extrabold">Data</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400">Your edits are saved on this device. The original timetable is never overwritten, so you can restore it any time.</p>
      <div className="flex flex-wrap gap-2">
        <button className={dangerBtn} onClick={() => window.confirm('Restore the original weekly timetable? Your custom weekly edits will be lost. History is kept.') && data.restoreTimetable()}>
          Restore default timetable
        </button>
        <button className={`${dangerBtn} !text-red-600 dark:!text-red-400`} onClick={resetAll}>Reset all data</button>
      </div>
    </section>
    </>
  )

  return (
    <div className="min-h-screen">
      <Nav view={view} onChange={setView} dark={dark} onToggleDark={() => setDark((d) => !d)} />
      <main className="mx-auto max-w-2xl px-4 pb-28 pt-6 md:ml-56 md:max-w-3xl md:px-8 md:pb-10 md:pt-10 lg:mx-auto lg:pl-56">
        {view === 'dashboard' ? (
          <Dashboard now={now} todayIdx={todayIdx} selectedIdx={selectedIdx} onSelectDay={setSelectedIdx}
            schedule={data.schedule} doneIds={doneIds} skippedIds={skippedIds} onToggle={toggle}
            onTimer={openTimer} timerStatusOf={timers.statusOf} timerSlot={timerSlot}
            edit={data.edit} onAdd={(input, repeat) => data.add(weekDates[selectedIdx], input, repeat)} />
        ) : view === 'progress' ? (
          <Progress data={data.userData} now={now} />
        ) : view === 'hackathon' ? (
          <HackathonWorkspace now={now} />
        ) : (
          <WeekView schedule={data.schedule} todayIdx={todayIdx} doneIds={doneIds} skippedIds={skippedIds}
            onToggle={toggle} onTimer={openTimer} timerStatusOf={timers.statusOf} footer={footer} />
        )}
      </main>
    </div>
  )
}
