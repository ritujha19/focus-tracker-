import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { toISO } from '../lib/date'
import { askAI, parseLocal, type DefaultWhen, type Draft } from '../lib/agent'
import type { Priority } from '../types'
import { Button, Card, field } from '../components/ui'
import DatePicker from '../components/DatePicker'
import WeekdayPicker from '../components/WeekdayPicker'

const EXAMPLE = `Japanese 60 min every day
JavaScript practice 1h 15m Mon Wed Fri
Gym 45 min weekdays
Dentist tomorrow 30 min important`

export default function Agent() {
  const { categories, settings, addTask, addRule } = useStore()
  const today = toISO(useNow())
  const [text, setText] = useState('')
  const [defaultWhen, setDefaultWhen] = useState<DefaultWhen>('today')
  const [aiReady, setAiReady] = useState(false)
  const [useAi, setUseAi] = useState(true)
  const [drafts, setDrafts] = useState<Draft[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => { // is the optional helper server running with a key?
    fetch('/api/agent/status').then((r) => (r.ok ? r.json() : null)).then((s) => setAiReady(!!s?.configured)).catch(() => setAiReady(false))
  }, [])

  const create = async () => {
    if (!text.trim()) return
    setBusy(true); setDone(null)
    const ctx = { today, categories, defaultMin: settings.defaultFocusMin, defaultWhen }
    try {
      if (aiReady && useAi) {
        try { setDrafts(await askAI(text, ctx)); setNote('Made by the AI agent. Check each task before adding.') }
        catch (e) { setDrafts(parseLocal(text, ctx)); setNote(`The AI agent was not available (${e instanceof Error ? e.message : 'error'}), so the local agent made this list. Check each task before adding.`) }
      } else { setDrafts(parseLocal(text, ctx)); setNote('Made by the local agent. Check each task before adding.') }
    } finally { setBusy(false) }
  }

  const patch = (id: string, p: Partial<Draft>) => setDrafts((all) => all && all.map((d) => (d.id === id ? { ...d, ...p } : d)))
  const chosen = (drafts ?? []).filter((d) => d.include && d.title.trim())

  const add = () => {
    let once = 0, repeats = 0
    for (const d of chosen) {
      const base = { title: d.title.trim(), categoryId: d.categoryId, priority: d.priority, estimateMin: d.estimateMin }
      if (d.repeat) { addRule({ ...base, weekdays: d.weekdays.length ? d.weekdays : [0, 1, 2, 3, 4, 5, 6], startDate: today, active: true }); repeats++ }
      else { addTask({ ...base, scheduledDate: d.date }); once++ }
    }
    setDone(`Added ${once} task${once === 1 ? '' : 's'} and ${repeats} repeating task${repeats === 1 ? '' : 's'}. Tasks for a later day can be completed on their day.`)
    setDrafts(null); setText('')
  }

  const seg = (on: boolean) => `min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl"><Sparkles className="text-accent" size={26} aria-hidden /> Task agent</h1>
        <p className="text-muted">Write what you want to do. The agent makes a list for you to check, then adds it.</p>
      </header>

      {done && <div role="status" className="rounded-2xl border border-line bg-surface p-4 text-sm">{done} <Link to="/tasks" className="font-semibold text-accent underline">My Tasks</Link> · <Link to="/schedule" className="font-semibold text-accent underline">My Schedule</Link></div>}

      <Card title="What do you want to do?">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={2000} aria-label="Your tasks" className={`${field} py-2`}
          placeholder={'One task per line. Say how long and when.\n\n' + EXAMPLE} />
        <button onClick={() => setText(EXAMPLE)} className="mt-1 min-h-[44px] text-sm font-semibold text-accent underline">Try an example</button>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
          <label className="text-sm">If I don’t say when
            <select value={defaultWhen} onChange={(e) => setDefaultWhen(e.target.value as DefaultWhen)} className={`${field} mt-1 w-48`}>
              <option value="today">Add it for today</option><option value="tomorrow">Add it for tomorrow</option><option value="daily">Repeat every day</option><option value="weekdays">Repeat on weekdays</option>
            </select>
          </label>
          <label className={`flex min-h-[44px] items-center gap-2 text-sm ${aiReady ? '' : 'text-muted'}`}>
            <input type="checkbox" className="h-5 w-5" checked={aiReady && useAi} disabled={!aiReady} onChange={(e) => setUseAi(e.target.checked)} /> Use the AI agent
          </label>
        </div>
        <p className="mt-1 text-xs text-muted">
          {aiReady ? 'The AI agent sends your text to an AI service to understand it. Turn it off to stay fully local.' : 'The local agent works on your device with no setup. For the optional AI agent, see the README.'}
        </p>
        <div className="mt-3"><Button onClick={create} disabled={busy || !text.trim()}>{busy ? 'Working…' : 'Make my list'}</Button></div>
      </Card>

      {drafts && (
        <section aria-label="Draft tasks" className="space-y-3">
          <h2 className="font-bold">Check your list ({chosen.length} selected)</h2>
          {note && <p className="text-sm text-muted">{note}</p>}
          {drafts.length === 0 && <Card><p className="text-sm">I could not find any tasks. Try one per line, like “Japanese 60 min every day”.</p></Card>}
          <ul className="space-y-3">
            {drafts.map((d) => (
              <li key={d.id} className={`space-y-3 rounded-2xl border border-line bg-surface p-4 ${d.include ? '' : 'opacity-60'}`}>
                <div className="flex items-center gap-3">
                  <input type="checkbox" className="h-5 w-5 shrink-0" checked={d.include} onChange={(e) => patch(d.id, { include: e.target.checked })} aria-label={`Add ${d.title}`} />
                  <input value={d.title} onChange={(e) => patch(d.id, { title: e.target.value })} aria-label="Task name" className={field} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-muted">Minutes<input type="number" min={1} max={600} value={d.estimateMin} onChange={(e) => patch(d.id, { estimateMin: Math.max(1, Math.min(600, parseInt(e.target.value, 10) || 1)) })} className={`${field} mt-1`} /></label>
                  <label className="text-xs text-muted">Category<select value={d.categoryId} onChange={(e) => patch(d.id, { categoryId: e.target.value })} className={`${field} mt-1`}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                  <label className="text-xs text-muted">Priority<select value={d.priority} onChange={(e) => patch(d.id, { priority: e.target.value as Priority })} className={`${field} mt-1`}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
                </div>
                <div role="group" aria-label="When" className="flex gap-2">
                  <button type="button" aria-pressed={!d.repeat} onClick={() => patch(d.id, { repeat: false })} className={seg(!d.repeat)}>One day</button>
                  <button type="button" aria-pressed={d.repeat} onClick={() => patch(d.id, { repeat: true, weekdays: d.weekdays.length ? d.weekdays : [0, 1, 2, 3, 4] })} className={seg(d.repeat)}>Repeats</button>
                </div>
                {d.repeat ? <WeekdayPicker value={d.weekdays} onChange={(v) => patch(d.id, { weekdays: v })} /> : <DatePicker label="Day" value={d.date} min={today} onChange={(v) => v && patch(d.id, { date: v })} />}
              </li>
            ))}
          </ul>
          {drafts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={add} disabled={chosen.length === 0}>Add {chosen.length} to my planner</Button>
              <Button variant="ghost" onClick={() => setDrafts(null)}>Discard list</Button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
