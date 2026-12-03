import { useCallback, useEffect, useRef, useState } from 'react'
import type { Task } from '../types'
import { notifyDone, requestNotifyPermission, unlockAudio } from '../lib/alert'

export interface TimerEntry {
  totalSec: number          // original duration + any extensions
  remainingSec: number      // accurate when paused/idle; refreshed while running
  endAt: number | null      // epoch ms when it hits zero (null = not running)
  finished: boolean
  alerted: boolean          // sound/notification already fired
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
  return { totalSec: sec, remainingSec: sec, endAt: null, finished: false, alerted: false }
}
const secondsLeft = (endAt: number, now: number) => Math.max(0, Math.ceil((endAt - now) / 1000))

/** Returns a copy of timers where everything except `keepId` is paused (remaining time kept). */
function pauseOthers(timers: Record<string, TimerEntry>, keepId: string, now: number) {
  const out = { ...timers }
  for (const k of Object.keys(out)) {
    const e = out[k]
    if (k !== keepId && e.endAt !== null) out[k] = { ...e, remainingSec: secondsLeft(e.endAt, now), endAt: null }
  }
  return out
}

export function useTimers(getTask: (id: string) => Task | undefined, soundOn: boolean) {
  const [state, setState] = useState<Stored>(load)

  // Refs let the effects below read the latest values without re-subscribing.
  const getTaskRef = useRef(getTask); getTaskRef.current = getTask
  const soundRef = useRef(soundOn); soundRef.current = soundOn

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
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [runningId])

  // Side effect (sound/notification) lives in its own effect, not inside setState.
  useEffect(() => {
    const id = Object.keys(state.timers).find((k) => state.timers[k].finished && !state.timers[k].alerted)
    if (!id) return
    notifyDone(getTaskRef.current(id)?.title ?? 'Task', soundRef.current)
    setState((s) => ({ ...s, timers: { ...s.timers, [id]: { ...s.timers[id], alerted: true } } }))
  }, [state.timers])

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
    setState((s) => {
      const now = Date.now()
      const timers = pauseOthers(s.timers, t.id, now) // only one timer may run
      const cur = timers[t.id] ?? fresh(t)
      if (cur.finished || cur.remainingSec <= 0) return { timers, selectedId: t.id }
      timers[t.id] = { ...cur, endAt: now + cur.remainingSec * 1000 }
      return { timers, selectedId: t.id }
    })
  }

  const pause = (id: string) =>
    setState((s) => {
      const e = s.timers[id]
      if (!e || e.endAt === null) return s
      return { ...s, timers: { ...s.timers, [id]: { ...e, remainingSec: secondsLeft(e.endAt, Date.now()), endAt: null } } }
    })

  const reset = (t: Task) =>
    setState((s) => ({ ...s, timers: { ...s.timers, [t.id]: fresh(t) } }))

  const extend = (t: Task, minutes: number) => {
    unlockAudio()
    setState((s) => {
      const now = Date.now()
      const e = s.timers[t.id] ?? fresh(t)
      const add = minutes * 60
      if (e.endAt !== null) {
        return { ...s, timers: { ...s.timers, [t.id]: { ...e, totalSec: e.totalSec + add, remainingSec: e.remainingSec + add, endAt: e.endAt + add * 1000 } } }
      }
      if (e.finished) { // extending after "time's up" restarts the clock
        const timers = pauseOthers(s.timers, t.id, now)
        timers[t.id] = { totalSec: e.totalSec + add, remainingSec: add, endAt: now + add * 1000, finished: false, alerted: false }
        return { ...s, timers }
      }
      return { ...s, timers: { ...s.timers, [t.id]: { ...e, totalSec: e.totalSec + add, remainingSec: e.remainingSec + add } } }
    })
  }

  /** Forget a task's timer (used after Complete / Skip). */
  const dismiss = (id: string) =>
    setState((s) => {
      const timers = { ...s.timers }
      delete timers[id]
      return { timers, selectedId: s.selectedId === id ? null : s.selectedId }
    })

  return { selectedId: state.selectedId, runningId, entryOf, statusOf, select, start, pause, reset, extend, dismiss }
}
