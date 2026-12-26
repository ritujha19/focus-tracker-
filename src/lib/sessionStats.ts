import type { FocusSession } from '../types'
import { toISO } from './date'

// Only focus sessions count as focus time. Breaks are stored but never added up here.
const dayOf = (s: FocusSession) => toISO(new Date(s.endedAt))
const focus = (sessions: FocusSession[]) => sessions.filter((s) => s.kind === 'focus')

export const focusSecInDates = (sessions: FocusSession[], dates: string[]) =>
  focus(sessions).filter((s) => dates.includes(dayOf(s))).reduce((a, s) => a + s.actualSec, 0)
export const focusSecOn = (sessions: FocusSession[], date: string) => focusSecInDates(sessions, [date])
export const startedOn = (sessions: FocusSession[], date: string) => focus(sessions).filter((s) => dayOf(s) === date).length
export const finishedOn = (sessions: FocusSession[], date: string) => focus(sessions).filter((s) => s.reachedZero && dayOf(s) === date).length

export const fmtSec = (sec: number) => {
  if (sec < 60) return `${sec} sec`
  const m = Math.round(sec / 60), h = Math.floor(m / 60)
  return h ? `${h} h ${m % 60} min` : `${m} min`
}
