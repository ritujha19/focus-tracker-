import { useEffect, useState } from 'react'
import { formatLongDate } from '../lib/date'

interface Item { id: string; text: string; done: boolean }
interface HState { deadline: string; items: Record<string, Item[]> }

const KEY = 'ft.hackathon.v1'
const DEFAULT_DEADLINE = '2027-02-15' // 15 Feb: edit it in the app if the year is wrong

const SECTIONS: { id: string; title: string; starter: string[] }[] = [
  { id: 'features', title: 'Feature development', starter: ['Define the core features (MVP)', 'Build the main user flow', 'Cut anything not needed for the demo'] },
  { id: 'design', title: 'UI/UX design', starter: ['Sketch the main screens', 'Pick colors and fonts', 'Check the mobile layout'] },
  { id: 'ai', title: 'AI integration', starter: ['Choose the AI model or API', 'Get one working prompt', 'Handle errors and slow responses'] },
  { id: 'stack', title: 'Frontend and backend', starter: ['Set up the project and repo', 'Build the API endpoints', 'Connect frontend to backend'] },
  { id: 'testing', title: 'Testing and debugging', starter: ['Test the main flow end to end', 'Fix the top bugs', 'Test on phone and laptop'] },
  { id: 'submit', title: 'Submission preparation', starter: ['Write the project description', 'Record the demo video', 'Prepare screenshots or slides', 'Submit before the deadline'] },
]

function load(): HState {
  let saved: Partial<HState> = {}
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* start fresh */ }
  const items: Record<string, Item[]> = {}
  for (const s of SECTIONS) {
    items[s.id] = saved.items?.[s.id] ?? s.starter.map((text, i) => ({ id: `${s.id}-${i}`, text, done: false }))
  }
  return { deadline: saved.deadline ?? DEFAULT_DEADLINE, items }
}

/** Whole calendar days from today to the deadline (negative = passed). */
function daysUntil(deadline: string, now: Date): number {
  const [y, m, d] = deadline.split('-').map(Number)
  const due = new Date(y, m - 1, d)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((due.getTime() - today.getTime()) / 86_400_000) // round absorbs daylight-saving shifts
}

export default function HackathonWorkspace({ now }: { now: Date }) {
  const [state, setState] = useState<HState>(load)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage blocked */ }
  }, [state])

  const setSection = (id: string, fn: (list: Item[]) => Item[]) =>
    setState((s) => ({ ...s, items: { ...s.items, [id]: fn(s.items[id]) } }))

  const all = Object.values(state.items).flat()
  const done = all.filter((i) => i.done).length
  const pct = all.length === 0 ? 0 : Math.round((done / all.length) * 100)
  const left = daysUntil(state.deadline, now)
  const [y, m, d] = state.deadline.split('-').map(Number)

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Hackathon</h1>

      <section className="rounded-3xl bg-slate-900 p-5 text-white dark:bg-slate-800" aria-label="Deadline">
        <p className="text-sm text-slate-300">Deadline: {formatLongDate(new Date(y, m - 1, d))}</p>
        <p className="text-5xl font-extrabold tabular-nums">
          {left > 0 ? `${left} day${left === 1 ? '' : 's'} left` : left === 0 ? 'Due today' : 'Deadline passed'}
        </p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-teal-400 transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-300">{done} of {all.length} checklist items done ({pct}%)</p>
        <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-300">
          Change deadline
          <input type="date" value={state.deadline} onChange={(e) => e.target.value && setState((s) => ({ ...s, deadline: e.target.value }))}
            className="min-h-[44px] rounded-xl bg-white/10 px-3 text-white [color-scheme:dark]" />
        </label>
        {left >= 0 && left <= 14 && (
          <p className="mt-4 rounded-2xl bg-teal-500/20 p-3 text-sm" role="note">
            The deadline is close. Swap optional Technology Research sessions for hackathon work, and keep your total hours the same.
          </p>
        )}
      </section>

      {SECTIONS.map((sec) => {
        const list = state.items[sec.id]
        const draft = drafts[sec.id] ?? ''
        const add = (e: React.FormEvent) => {
          e.preventDefault()
          const text = draft.trim()
          if (!text) return
          setSection(sec.id, (l) => [...l, { id: String(Date.now()), text, done: false }])
          setDrafts((x) => ({ ...x, [sec.id]: '' }))
        }
        return (
          <section key={sec.id} aria-label={sec.title}>
            <h2 className="mb-2 flex items-baseline justify-between font-extrabold">
              {sec.title}
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{list.filter((i) => i.done).length}/{list.length}</span>
            </h2>
            <ul className="space-y-2">
              {list.map((it) => (
                <li key={it.id} className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-sm dark:bg-slate-900">
                  <button onClick={() => setSection(sec.id, (l) => l.map((x) => x.id === it.id ? { ...x, done: !x.done } : x))}
                    aria-pressed={it.done} aria-label={`${it.done ? 'Mark incomplete' : 'Mark complete'}: ${it.text}`}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${it.done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                    {it.done && <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 13l4 4L19 7" /></svg>}
                  </button>
                  <span className={`flex-1 ${it.done ? 'text-slate-400 line-through' : ''}`}>{it.text}</span>
                  <button onClick={() => setSection(sec.id, (l) => l.filter((x) => x.id !== it.id))} aria-label={`Delete: ${it.text}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800">×</button>
                </li>
              ))}
            </ul>
            <form onSubmit={add} className="mt-2 flex gap-2">
              <input value={draft} onChange={(e) => setDrafts((x) => ({ ...x, [sec.id]: e.target.value }))} placeholder="Add an item"
                aria-label={`Add item to ${sec.title}`}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900" />
              <button type="submit" className="min-h-[44px] rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700">Add</button>
            </form>
          </section>
        )
      })}
    </div>
  )
}
