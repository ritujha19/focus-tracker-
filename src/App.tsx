import { useEffect, useState } from 'react'
import type { DayIndex, View } from './types'
import { DEFAULT_SCHEDULE } from './data/schedule'
import { dayIndexOf } from './lib/date'
import Nav from './components/Nav'
import Dashboard from './components/Dashboard'
import WeekView from './components/WeekView'

/** Re-reads the clock every 30s so the app switches to the new day at midnight. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export default function App() {
  const now = useNow()
  const todayIdx = dayIndexOf(now)

  const [view, setView] = useState<View>('dashboard')
  const [selectedIdx, setSelectedIdx] = useState<DayIndex>(todayIdx)
  // Stage 1: completion lives in memory only. Stage 3 moves it to localStorage by date.
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set())
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggle = (id: string) =>
    setDoneIds((prev) => {
      const next = new Set(prev) // copy: React state must never be mutated in place
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="min-h-screen">
      <Nav view={view} onChange={setView} dark={dark} onToggleDark={() => setDark((d) => !d)} />
      <main className="mx-auto max-w-2xl px-4 pb-28 pt-6 md:ml-56 md:max-w-3xl md:px-8 md:pb-10 md:pt-10 lg:mx-auto lg:pl-56">
        {view === 'dashboard' ? (
          <Dashboard now={now} todayIdx={todayIdx} selectedIdx={selectedIdx} onSelectDay={setSelectedIdx}
            schedule={DEFAULT_SCHEDULE} doneIds={doneIds} onToggle={toggle} />
        ) : (
          <WeekView schedule={DEFAULT_SCHEDULE} todayIdx={todayIdx} doneIds={doneIds} onToggle={toggle} />
        )}
      </main>
    </div>
  )
}
