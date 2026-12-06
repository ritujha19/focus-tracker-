import { useEffect, useState } from 'react'

export interface Prefs {
  scheduledEnabled: boolean        // false = hide the weekly template, show only one-time tasks
  busy: Record<string, number>     // date -> max tasks to show that day ("busy-day mode")
  reminderEnabled: boolean
  reminderTime: string             // "HH:MM"
}
const KEY = 'ft.prefs.v1'
const DEFAULTS: Prefs = { scheduledEnabled: true, busy: {}, reminderEnabled: false, reminderTime: '08:00' }

function load(): Prefs {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULTS }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* storage blocked */ }
  }, [prefs])

  const update = (p: Partial<Prefs>) => setPrefs((s) => ({ ...s, ...p }))
  const setBusy = (date: string, cap: number | null) =>
    setPrefs((s) => {
      const busy = { ...s.busy }
      if (cap) busy[date] = cap
      else delete busy[date]
      return { ...s, busy }
    })
  return { prefs, update, setBusy }
}
