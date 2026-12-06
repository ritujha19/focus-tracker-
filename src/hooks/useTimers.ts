import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task } from '../types'
import { notifyDone, requestNotifyPermission, startAlarm, stopAlarm, unlockAudio } from '../lib/alert'

export interface TimerEntry {
  totalSec: number          // original duration + any extensions
  remainingSec: number      // accurate when paused/idle; refreshed while running
  endAt: number | null      // epoch ms when it hits zero (null = not running)
  finished: boolean
  alerted: boolean          // sound/notification already fired
  bankedSec: number         // elapsed seconds already written to history
}
export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished'

interface Stored { timers: Record<string, TimerEntry>; selectedId: string | null }
const KEY = 'ft.timers.v1'

function load(): Stored {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw)
      if (p && typeof p.timers === 'object') return { timers: p.timers, selectedId: p.selectedId ?? null }
    }
  } catch { /* corrupted data: start fresh */ }
  return { timers: {}, selectedId: null }
}

const fresh = (t: Task): TimerEntry => {
  const sec = (t.durationMin ?? 0) * 60
  return { totalSec: sec, remainingSec: sec, endAt: null, finished: false, alerted: false, bankedSec: 0 }
}
const secondsLeft = (endAt: number, now: number) => Math.max(0, Math.ceil((endAt - now) / 1000))

/** Returns a copy of timers where everything except `keepId` is paused (remaining time kept). */
function pauseOthers(timers: Record<string, TimerEntry>, keepId: string, now: number, banks: Record<string, number>) {
  const out = { ...timers }
  for (const k of Object.keys(out)) {
    const e = out[k]
    if (k !== keepId && e.endAt !== null) out[k] = { ...e, remainingSec: secondsLeft(e.endAt, now), endAt: null, bankedSec: banks[k] ?? e.bankedSec ?? 0 }
  }
  return out
}

/** Ticks from a Web Worker: unlike page timers, browsers don't throttle it when the tab is in the background. */
function startTicker(cb: () => void, ms: number) {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }))
    const w = new Worker(url)
    w.onmessage = cb
    return () => { w.terminate(); URL.revokeObjectURL(url) }
  } catch {
    const id = setInterval(cb, ms)
    return () => clearInterval(id)
  }
}

export function useTimers(getTask: (id: string) => Task | undefined, soundOn: boolean, onLog: (id: string, sec: number, sessionDone: boolean) => void) {
  const [state, setState] = useState<Stored>(load)

  // Refs let the effects below read the latest values without re-subscribing.
  const getTaskRef = useRef(getTask); getTaskRef.current = getTask
  const soundRef = useRef(soundOn); soundRef.current = soundOn
  const logRef = useRef(onLog); logRef.current = onLog
  const lastLog = useRef<{ key: string; t: number } | null>(null)
  const [ringing, setRinging] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full/blocked */ }
  }, [state])

  const runningId = Object.keys(state.timers).find((k) => state.timers[k].endAt !== null) ?? null

  // Tick: recompute remaining time from the clock (never "subtract 1"), so it stays
  // correct in background tabs and after a refresh.
  useEffect(() => {
    if (!runningId) return
    const tick = () =>
      setState((s) => {
        const e = s.timers[runningId]
        if (!e || e.endAt === null) return s
        const left = secondsLeft(e.endAt, Date.now())
        if (left === 0) return { ...s, timers: { ...s.timers, [runningId]: { ...e, remainingSec: 0, endAt: null, finished: true } } }
        if (left === e.remainingSec) return s
        return { ...s, timers: { ...s.timers, [runningId]: { ...e, remainingSec: left } } }
      })
    tick()
    return startTicker(tick, 250)
  }, [runningId])

  // Side effect (sound/notification) lives in its own effect, not inside setState.
  useEffect(() => {
    const id = Object.keys(state.timers).find((k) => state.timers[k].finished && !state.timers[k].alerted)
    if (!id) return
    const e = state.timers[id]
    const key = `${id}:${e.totalSec}`
    if (lastLog.current?.key === key && Date.now() - lastLog.current.t < 2000) return // dev StrictMode runs effects twice
    lastLog.current = { key, t: Date.now() }
    logRef.current(id, Math.max(0, e.totalSec - (e.bankedSec ?? 0)), true) // the run reached zero: +1 finished session
    const title = getTaskRef.current(id)?.title ?? 'Task'
    if (soundRef.current) { setRinging(true); startAlarm(() => setRinging(false)) } // repeating alarm
    void notifyDone(title)
    setState((s) => ({ ...s, timers: { ...s.timers, [id]: { ...s.timers[id], alerted: true, bankedSec: e.totalSec } } }))
  }, [state.timers])

  // The alarm stops once no timer is in the "time's up" state (extended, reset, completed or skipped).
  useEffect(() => {
    if (!Object.values(state.timers).some((e) => e.finished)) { stopAlarm(); setRinging(false) }
  }, [state.timers])
  const silence = () => { stopAlarm(); setRinging(false) }

  const entryOf = useCallback((t: Task) => state.timers[t.id] ?? fresh(t), [state.timers])

  const statusOf = (id: string): TimerStatus => {
    const e = state.timers[id]
    if (!e) return 'idle'
    if (e.finished) return 'finished'
    if (e.endAt !== null) return 'running'
    return e.remainingSec < e.totalSec ? 'paused' : 'idle'
  }

  const select = (id: string) => setState((s) => ({ ...s, selectedId: id }))

  const start = (t: Task) => {
    unlockAudio(); requestNotifyPermission() // must happen inside the click
    const banks = bankRunning(t.id)
    setState((s) => {
      const now = Date.now()
      const timers = pauseOthers(s.timers, t.id, now, banks) // only one timer may run
      const cur = timers[t.id] ?? fresh(t)
      if (cur.finished || cur.remainingSec <= 0) return { timers, selectedId: t.id }
      timers[t.id] = { ...cur, endAt: now + cur.remainingSec * 1000 }
      return { timers, selectedId: t.id }
    })
  }

  // --- history: write elapsed focus seconds to the day's record (side effects stay OUTSIDE setState) ---
  const remainingOf = (e: TimerEntry) => (e.endAt !== null ? secondsLeft(e.endAt, Date.now()) : e.remainingSec)
  const commit = (id: string, e: TimerEntry, remaining: number) => {
    const elapsed = Math.max(e.totalSec - remaining, e.bankedSec ?? 0)
    const delta = elapsed - (e.bankedSec ?? 0)
    if (delta > 0) logRef.current(id, delta, false)
    return elapsed
  }
  const bankRunning = (keepId: string) => {
    const banks: Record<string, number> = {}
    for (const [k, e] of Object.entries(state.timers)) if (k !== keepId && e.endAt !== null) banks[k] = commit(k, e, remainingOf(e))
    return banks
  }

  const pause = (id: string) => {
    const e = state.timers[id]
    if (!e || e.endAt === null) return
    const rem = remainingOf(e)
    const banked = commit(id, e, rem)
    setState((s) => ({ ...s, timers: { ...s.timers, [id]: { ...e, remainingSec: rem, endAt: null, bankedSec: banked } } }))
  }

  const reset = (t: Task) => {
    const e = state.timers[t.id]
    if (e) commit(t.id, e, remainingOf(e)) // keep the time already focused
    setState((s) => ({ ...s, timers: { ...s.timers, [t.id]: fresh(t) } }))
  }

  const extend = (t: Task, minutes: number) => {
    unlockAudio()
    const banks = bankRunning(t.id)
    setState((s) => {
      const now = Date.now()
      const e = s.timers[t.id] ?? fresh(t)
      const add = minutes * 60
      if (e.endAt !== null) {
        return { ...s, timers: { ...s.timers, [t.id]: { ...e, totalSec: e.totalSec + add, remainingSec: e.remainingSec + add, endAt: e.endAt + add * 1000 } } }
      }
      if (e.finished) { // extending after "time's up" restarts the clock
        const timers = pauseOthers(s.timers, t.id, now, banks)
        timers[t.id] = { totalSec: e.totalSec + add, remainingSec: add, endAt: now + add * 1000, finished: false, alerted: false, bankedSec: e.bankedSec ?? 0 }
        return { ...s, timers }
      }
      return { ...s, timers: { ...s.timers, [t.id]: { ...e, totalSec: e.totalSec + add, remainingSec: e.remainingSec + add } } }
    })
  }

  /** Forget a task's timer (used after Complete / Skip). */
  const dismiss = (id: string) => {
    const e = state.timers[id]
    if (e) commit(id, e, remainingOf(e))
    setState((s) => {
      const timers = { ...s.timers }
      delete timers[id]
      return { timers, selectedId: s.selectedId === id ? null : s.selectedId }
    })
  }

  return { ringing, silence, selectedId: state.selectedId, runningId, entryOf, statusOf, select, start, pause, reset, extend, dismiss }
}
