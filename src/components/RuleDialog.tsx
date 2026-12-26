import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { Priority } from '../types'
import { toISO } from '../lib/date'
import { Button, field } from './ui'
import WeekdayPicker from './WeekdayPicker'
import DatePicker from './DatePicker'

const PRIORITIES: Priority[] = ['low', 'medium', 'high']

/** Mount to open. ruleId = null creates a new repeating task. */
export default function RuleDialog({ ruleId, onClose }: { ruleId: string | null; onClose: () => void }) {
  const { rules, categories, addRule, updateRule, deleteRule, settings } = useStore()
  const rule = rules.find((r) => r.id === ruleId)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])

  const [title, setTitle] = useState(rule?.title ?? '')
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? categories[0].id)
  const [priority, setPriority] = useState<Priority>(rule?.priority ?? 'medium')
  const [mins, setMins] = useState(String(rule?.estimateMin ?? settings.defaultFocusMin))
  const [weekdays, setWeekdays] = useState<number[]>(rule?.weekdays ?? [0, 1, 2, 3, 4])
  const [startDate, setStartDate] = useState(rule?.startDate ?? toISO(new Date()))
  const [endDate, setEndDate] = useState(rule?.endDate ?? '')

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(mins, 10)
    const data = { title: title.trim(), categoryId, priority, estimateMin: n > 0 ? n : 25, weekdays, startDate, endDate: endDate || undefined }
    if (!data.title || weekdays.length === 0) return
    if (rule) updateRule(rule.id, data)
    else addRule({ ...data, active: true })
    onClose()
  }
  const seg = (on: boolean) => `min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold capitalize ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="rd-title"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      <form onSubmit={save} className="space-y-4 p-5">
        <h2 id="rd-title" className="text-lg font-extrabold">{rule ? 'Edit repeating task' : 'New repeating task'}</h2>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task name" aria-label="Task name" className={field} required />
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${field} mt-1`}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
          <label className="text-sm">Estimate (min)
            <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} className={`${field} mt-1`} />
          </label>
        </div>
        <div>
          <p className="mb-1 text-sm">Priority</p>
          <div className="flex gap-2">{PRIORITIES.map((p) => <button type="button" key={p} aria-pressed={priority === p} onClick={() => setPriority(p)} className={seg(priority === p)}>{p}</button>)}</div>
        </div>
        <div>
          <p className="mb-1 text-sm">Repeats on</p>
          <WeekdayPicker value={weekdays} onChange={setWeekdays} />
          {weekdays.length === 0 && <p className="mt-1 text-xs text-muted">Pick at least one day.</p>}
        </div>
        <DatePicker label="Starts" value={startDate} onChange={(v) => v && setStartDate(v)} />
        <DatePicker label="Ends (optional)" value={endDate} onChange={setEndDate} clearable />
        <p className="text-xs text-muted">Changes apply to future days. Past and completed tasks stay as they are.</p>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          {rule
            ? <button type="button" onClick={() => window.confirm('Delete this repeating task? Future days lose it. Past and completed tasks stay.') && (deleteRule(rule.id), onClose())} className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-bg dark:text-rose-300">Delete</button>
            : <span />}
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={weekdays.length === 0}>Save</Button></div>
        </div>
      </form>
    </dialog>
  )
}
