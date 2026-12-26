<<<<<<< HEAD
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import { StoreProvider } from './store'
import { TimerProvider } from './timer'
import Agent from './pages/Agent'
import Dashboard from './pages/Dashboard'
import FocusRoom from './pages/FocusRoom'
import Insights from './pages/Insights'
import ProjectDetail from './pages/ProjectDetail'
import Projects from './pages/Projects'
import Restart from './pages/Restart'
import Schedule from './pages/Schedule'
import Settings from './pages/Settings'
import Tasks from './pages/Tasks'

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <TimerProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="tasks" element={<Tasks />} />
              <Route path="focus" element={<FocusRoom />} />
              <Route path="schedule" element={<Schedule />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="restart" element={<Restart />} />
              <Route path="insights" element={<Insights />} />
              <Route path="agent" element={<Agent />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </TimerProvider>
      </StoreProvider>
    </BrowserRouter>
=======
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayIndex, Task, View } from './types'
import { dayIndexOf, formatClock, formatMinutes, parseISO, toISO, weekDatesOf } from './lib/date'
import { applyPrefs } from './lib/stats'
import { showNotification } from './lib/alert'
import { usePrefs } from './hooks/usePrefs'
import { splitId, useData } from './hooks/useData'
import { useTimers } from './hooks/useTimers'
import Nav from './components/Nav'
import Dashboard from './components/Dashboard'
import WeekView from './components/WeekView'
import TimerPanel from './components/TimerPanel'
import HackathonWorkspace from './components/HackathonWorkspace'
import Progress from './components/Progress'
import AlertSettings from './components/AlertSettings'
import RoutineSection from './components/RoutineSection'
import PrefsCard from './components/PrefsCard'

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

  // What you actually see: weekly template (if enabled) minus anything hidden by busy-day mode.
  const { prefs, update: updatePrefs, setBusy } = usePrefs()
  const visibleSchedule = useMemo(() => {
    const out = {} as Record<DayIndex, Task[]>
    for (let i = 0; i < 7; i++) out[i as DayIndex] = applyPrefs(data.schedule[i as DayIndex], prefs, weekDates[i])
    return out
  }, [data.schedule, prefs, weekDates])

  // Daily reminder: once per day, within 2 hours after the chosen time, while the app is open.
  useEffect(() => {
    if (!prefs.reminderEnabled) return
    const [rh, rm] = prefs.reminderTime.split(':').map(Number)
    const diff = now.getHours() * 60 + now.getMinutes() - (rh * 60 + rm)
    if (diff < 0 || diff > 120 || localStorage.getItem('ft.reminder.last') === todayISO) return
    localStorage.setItem('ft.reminder.last', todayISO)
    const left = visibleSchedule[todayIdx].filter((t) => !data.doneIds.has(t.id) && !data.skippedIds.has(t.id))
    const total = left.reduce((s, t) => s + (t.durationMin ?? 0), 0)
    void showNotification('Focus Tracker', left.length ? `${left.length} task${left.length === 1 ? '' : 's'} planned today (${formatMinutes(total)}).` : 'Nothing left to do today.')
  }, [now, prefs.reminderEnabled, prefs.reminderTime])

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
    <RoutineSection now={now} />
    <PrefsCard prefs={prefs} onChange={updatePrefs} />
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
            schedule={visibleSchedule} doneIds={doneIds} skippedIds={skippedIds} onToggle={toggle}
            onTimer={openTimer} timerStatusOf={timers.statusOf} timerSlot={timerSlot}
            edit={data.edit} onAdd={(input, repeat) => data.add(weekDates[selectedIdx], input, repeat)}
            busyCap={prefs.busy[weekDates[selectedIdx]]} hiddenCount={data.schedule[selectedIdx].length - visibleSchedule[selectedIdx].length}
            onBusy={(cap) => setBusy(weekDates[selectedIdx], cap)} />
        ) : view === 'progress' ? (
          <Progress data={data.userData} now={now} prefs={prefs} />
        ) : view === 'hackathon' ? (
          <HackathonWorkspace now={now} />
        ) : (
          <WeekView schedule={visibleSchedule} todayIdx={todayIdx} doneIds={doneIds} skippedIds={skippedIds}
            onToggle={toggle} onTimer={openTimer} timerStatusOf={timers.statusOf} footer={footer} />
        )}
      </main>
    </div>
>>>>>>> cf86d6abba05931ae2281f3e879aa667747245aa
  )
}
