import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from './store'
import type { SessionKind, Task } from './types'
import { showNotification, requestNotifyPermission, startAlarm, stopAlarm, unlockAudio } from './lib/alert'
import { startTicker } from './lib/ticker'
import { formatClock, toISO } from './lib/date'

export interface TimerState {
  kind: SessionKind
  taskId?: string          // for a break: the task you return to afterwards
  baseSec: number          // what Reset returns to
  totalSec: number         // baseSec + extensions
  remainingSec: number     // exact only while not running
  endAt: number | null     // epoch ms when it reaches zero (timestamp-based, not "minus 1 per tick")
  startedAt?: string       // ISO time of the first Start of this run
  finished: boolean
}
export type TimerStatus = 'idle' | 'ready' | 'running' | 'paused' | 'finished'

interface TimerApi {
  timer: TimerState | null
  status: TimerStatus
  ringing: boolean
  loadTask: (t: Task) => void
  loadQuick: (min: number) => void
  setMinutes: (min: number) => void
  start: () => void
  pause: () => void
  reset: () => void
  extend: (min: number) => void
  skip: () => void
  endSession: () => void
  completeTask: () => void
  silence: () => void
  nextLabel: () => string
}
const Ctx = createContext<TimerApi | null>(null)
const KEY = 'ft2.timer.v1'

const fresh = (kind: SessionKind, taskId: string | undefined, sec: number): TimerState =>
  ({ kind, taskId, baseSec: sec, totalSec: sec, remainingSec: sec, endAt: null, finished: false })

function loadSaved(): TimerState | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (p && typeof p.totalSec === 'number' && typeof p.remainingSec === 'number') return p
  } catch { /* ignore */ }
  return null
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const { tasks, sessions, settings, addSession, toggleDone } = useStore()
  const [timer, setTimer] = useState<TimerState | null>(loadSaved)
  const [ringing, setRinging] = useState(false)

  // Actions read these refs, so they never use stale state and side effects run exactly once.
  const ref = useRef(timer)
  const latest = useRef({ tasks, sessions, settings, addSession, toggleDone })
  latest.current = { tasks, sessions, settings, addSession, toggleDone }

  const apply = (n: TimerState | null) => {
    ref.current = n
    setTimer(n)
    try { n ? localStorage.setItem(KEY, JSON.stringify(n)) : localStorage.removeItem(KEY) } catch { /* storage blocked */ }
  }
  const remainingOf = (s: TimerState) => (s.endAt !== null ? Math.max(0, Math.ceil((s.endAt - Date.now()) / 1000)) : s.remainingSec)

  /** Writes one history record for this run. */
  const logRun = (s: TimerState, reachedZero: boolean) => {
    const actualSec = reachedZero ? s.totalSec : s.totalSec - remainingOf(s)
    if (!reachedZero && actualSec < 10) return // ignore accidental taps
    latest.current.addSession({
      taskId: s.kind === 'focus' ? s.taskId : undefined, kind: s.kind,
      startedAt: s.startedAt ?? new Date().toISOString(), endedAt: new Date().toISOString(),
      plannedSec: s.totalSec, actualSec, reachedZero,
    })
  }
  const endCurrent = (s: TimerState | null) => { if (s && s.startedAt && !s.finished) logRun(s, false) } // finished runs are already logged

  /** Pomodoro: what comes after this phase. */
  const planNext = (s: TimerState): TimerState => {
    const st = latest.current.settings
    if (s.kind === 'focus') {
      const today = toISO(new Date())
      const n = latest.current.sessions.filter((x) => x.kind === 'focus' && x.reachedZero && toISO(new Date(x.endedAt)) === today).length
      const long = n > 0 && n % st.longBreakEvery === 0
      return fresh(long ? 'longBreak' : 'shortBreak', s.taskId, (long ? st.longBreakMin : st.shortBreakMin) * 60)
    }
    const task = latest.current.tasks.find((t) => t.id === s.taskId && t.status === 'open')
    return fresh('focus', task?.id, (task && !st.pomodoro ? task.estimateMin : st.defaultFocusMin) * 60)
  }
  const afterRun = (s: TimerState) => apply(latest.current.settings.pomodoro ? planNext(s) : null)

  const finish = (s: TimerState) => {
    logRun(s, true)
    apply({ ...s, remainingSec: 0, endAt: null, finished: true })
    const task = latest.current.tasks.find((t) => t.id === s.taskId)
    if (latest.current.settings.soundOn) { setRinging(true); startAlarm(() => setRinging(false)) }
    void showNotification(s.kind === 'focus' ? "Time's up" : 'Break is over', s.kind === 'focus' ? `${task?.title ?? 'Focus session'}: did you finish?` : 'Ready to get back to it?', 'timer-done')
  }

  // Countdown: recompute from the clock on every tick, and again when the tab becomes visible.
  const running = timer?.endAt != null
  useEffect(() => {
    if (!running) return
    const tick = () => {
      const s = ref.current
      if (!s || s.endAt === null) return
      const left = Math.ceil((s.endAt - Date.now()) / 1000)
      if (left <= 0) finish(s)
      else if (left !== s.remainingSec) apply({ ...s, remainingSec: left })
    }
    tick()
    const stop = startTicker(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => { stop(); document.removeEventListener('visibilitychange', tick) }
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!timer?.finished) { stopAlarm(); setRinging(false) } }, [timer?.finished])

  useEffect(() => {
    document.title = timer && running ? `${formatClock(timer.remainingSec)} · Focus Tracker` : 'Focus Tracker'
  }, [timer?.remainingSec, running]) // eslint-disable-line react-hooks/exhaustive-deps

  const api: TimerApi = {
    timer, ringing,
    status: !timer ? 'idle' : timer.finished ? 'finished' : timer.endAt !== null ? 'running' : timer.startedAt ? 'paused' : 'ready',

    loadTask: (task) => {
      endCurrent(ref.current)
      const st = latest.current.settings
      apply(fresh('focus', task.id, (st.pomodoro ? st.defaultFocusMin : task.estimateMin) * 60)) // selecting a task loads its duration
    },
    loadQuick: (min) => { endCurrent(ref.current); apply(fresh('focus', undefined, Math.max(1, min) * 60)) },
    setMinutes: (min) => {
      const s = ref.current
      if (!s || s.startedAt || s.finished) return
      const sec = Math.min(600, Math.max(1, min)) * 60
      apply({ ...s, baseSec: sec, totalSec: sec, remainingSec: sec })
    },

    start: () => {
      const s = ref.current
      if (!s || s.finished || s.endAt !== null) return
      unlockAudio(); void requestNotifyPermission() // asked only when you actually start a timer
      apply({ ...s, endAt: Date.now() + s.remainingSec * 1000, startedAt: s.startedAt ?? new Date().toISOString() })
    },
    pause: () => {
      const s = ref.current
      if (s && s.endAt !== null) apply({ ...s, remainingSec: remainingOf(s), endAt: null })
    },
    reset: () => {
      const s = ref.current
      if (!s) return
      endCurrent(s) // keep the time already focused
      apply({ ...s, totalSec: s.baseSec, remainingSec: s.baseSec, endAt: null, startedAt: undefined, finished: false })
    },
    extend: (min) => {
      const s = ref.current
      if (!s) return
      unlockAudio()
      const add = min * 60
      if (s.finished) { // the finished run is already saved; the extension is a new run
        apply({ ...s, baseSec: add, totalSec: add, remainingSec: add, endAt: Date.now() + add * 1000, startedAt: new Date().toISOString(), finished: false })
      } else if (s.endAt !== null) {
        apply({ ...s, totalSec: s.totalSec + add, remainingSec: s.remainingSec + add, endAt: s.endAt + add * 1000 })
      } else {
        apply({ ...s, totalSec: s.totalSec + add, remainingSec: s.remainingSec + add })
      }
    },
    skip: () => { const s = ref.current; if (!s) return; endCurrent(s); afterRun(s) },
    endSession: () => { const s = ref.current; if (!s) return; endCurrent(s); afterRun(s) },
    completeTask: () => {
      const s = ref.current
      if (!s) return
      endCurrent(s)
      const task = latest.current.tasks.find((t) => t.id === s.taskId)
      if (task && task.status === 'open') latest.current.toggleDone(task.id)
      afterRun(s)
    },
    silence: () => { stopAlarm(); setRinging(false) },
    nextLabel: () => {
      const s = ref.current
      if (!s) return ''
      const n = planNext(s)
      return n.kind === 'focus' ? 'Back to focus' : n.kind === 'longBreak' ? 'Start long break' : 'Start short break'
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useTimer() {
  const t = useContext(Ctx)
  if (!t) throw new Error('useTimer must be used inside <TimerProvider>')
  return t
}

/** Load a task into the timer and open the Focus Room (asks first if a session is in progress). */
export function useFocusLauncher() {
  const { timer, loadTask } = useTimer()
  const { tasks } = useStore()
  const navigate = useNavigate()
  return (id: string) => {
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    if (timer?.startedAt && !timer.finished && !window.confirm('Switch tasks? Your current focus session will be saved as ended early.')) return
    loadTask(task)
    navigate('/focus')
  }
}
