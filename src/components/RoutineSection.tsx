import { useEffect, useState } from 'react'

interface Slot { id: string; start: string; end: string; label: string }
const KEY = 'ft.routine.v1'
const DEFAULT: Slot[] = [
  { id: 'r1', start: '05:30', end: '08:00', label: 'Gym' },
  { id: 'r2', start: '08:00', end: '09:00', label: 'Breakfast and bathing' },
  { id: 'r3', start: '09:00', end: '11:00', label: 'Rest / Personal Time' },
  { id: 'r4', start: '13:30', end: '14:15', label: 'Lunch' },
  { id: 'r5', start: '14:15', end: '15:15', label: 'Afternoon Nap' },
  { id: 'r6', start: '19:00', end: '21:00', label: 'Dinner / Personal Time' },
  { id: 'r7', start: '21:00', end: '21:20', label: 'Light Japanese Revision' },
  { id: 'r8', start: '22:30', end: '23:00', label: 'Sleep Target' },
]

function load(): Slot[] {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (Array.isArray(p)) return p
  } catch { /* use defaults */ }
  return DEFAULT
}

const input = 'min-h-[44px] rounded-xl border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-950'

/** Personal daily commitments. Kept separate: never counted in task statistics. */
export default function RoutineSection({ now }: { now: Date }) {
  const [slots, setSlots] = useState<Slot[]>(load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(slots)) } catch { /* storage blocked */ }
  }, [slots])

  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const patch = (id: string, p: Partial<Slot>) => setSlots((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const sorted = [...slots].sort((a, b) => a.start.localeCompare(b.start))

  return (
    <section aria-label="Daily routine" className="space-y-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900">
      <h2 className="font-extrabold">Daily routine</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400">Your personal commitments. They are not counted in task statistics.</p>
      <ul className="space-y-3">
        {sorted.map((s) => {
          const now_ = s.start <= hhmm && hhmm < s.end
          return (
            <li key={s.id} className={`flex flex-wrap items-center gap-2 rounded-2xl p-2 ${now_ ? 'bg-teal-50 ring-2 ring-teal-600 dark:bg-teal-500/10' : ''}`}>
              <input type="time" value={s.start} onChange={(e) => patch(s.id, { start: e.target.value })} aria-label={`Start time for ${s.label}`} className={input} />
              <span aria-hidden>–</span>
              <input type="time" value={s.end} onChange={(e) => patch(s.id, { end: e.target.value })} aria-label={`End time for ${s.label}`} className={input} />
              <input value={s.label} onChange={(e) => patch(s.id, { label: e.target.value })} aria-label="Routine item name" className={`${input} min-w-[8rem] flex-1`} />
              {now_ && <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">Now</span>}
              <button onClick={() => setSlots((x) => x.filter((y) => y.id !== s.id))} aria-label={`Delete ${s.label}`}
                className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800">×</button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setSlots((x) => [...x, { id: `r${Date.now()}`, start: '12:00', end: '12:30', label: 'New item' }])}
          className="min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700">Add item</button>
        <button onClick={() => window.confirm('Restore the original routine?') && setSlots(DEFAULT)}
          className="min-h-[44px] rounded-xl bg-slate-200 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">Restore default routine</button>
      </div>
    </section>
  )
}
