import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { Priority } from '../types'
import { addDaysISO, toISO } from '../lib/date'
import { Button, field } from './ui'
import DatePicker from './DatePicker'

type When = 'today' | 'tomorrow' | 'custom'
const PRIORITIES: Priority[] = ['low', 'medium', 'high']

/** Uses the native <dialog>: the browser handles focus trapping, Escape and the backdrop. */
export default function QuickAddDialog({ open, onClose, initialDate, projectId }: { open: boolean; onClose: () => void; initialDate?: string; projectId?: string }) {
  const { categories, settings, addTask, projects } = useStore()
  const ref = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState(categories[0].id)
  const [priority, setPriority] = useState<Priority>('medium')
  const [mins, setMins] = useState('25')
  const [when, setWhen] = useState<When>('today')
  const [date, setDate] = useState(toISO(new Date()))
  const [project, setProject] = useState('')

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setMins(String(settings.defaultFocusMin)); setProject(projectId ?? '')
      if (initialDate) { setWhen('custom'); setDate(initialDate) } else setWhen('today')
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open, settings.defaultFocusMin])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    const today = toISO(new Date())
    const n = parseInt(mins, 10)
    addTask({
      title: t, categoryId: cat, priority, projectId: project || undefined,
      estimateMin: n > 0 ? n : settings.defaultFocusMin,
      scheduledDate: when === 'today' ? today : when === 'tomorrow' ? addDaysISO(today, 1) : date,
    })
    setTitle(''); setWhen('today')
    onClose()
  }

  const seg = (on: boolean) => `min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold capitalize ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="qa-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      <form onSubmit={submit} className="space-y-4 p-5">
        <h2 id="qa-title" className="text-lg font-extrabold">Add a task</h2>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you want to do?" aria-label="Task title" className={field} required />
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Category
            <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${field} mt-1`}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Estimate (min)
            <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} className={`${field} mt-1`} />
          </label>
        </div>
        {projects.some((p) => p.status !== 'completed') && (
          <label className="block text-sm">Project
            <select value={project} onChange={(e) => setProject(e.target.value)} className={`${field} mt-1`}>
              <option value="">No project</option>
              {projects.filter((p) => p.status !== 'completed' || p.id === project).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        <div>
          <p className="mb-1 text-sm">Priority</p>
          <div className="flex gap-2">{PRIORITIES.map((p) => <button type="button" key={p} aria-pressed={priority === p} onClick={() => setPriority(p)} className={seg(priority === p)}>{p}</button>)}</div>
        </div>
        <div>
          <p className="mb-1 text-sm">When</p>
          <div className="flex gap-2">{(['today', 'tomorrow', 'custom'] as When[]).map((w) => <button type="button" key={w} aria-pressed={when === w} onClick={() => setWhen(w)} className={seg(when === w)}>{w === 'custom' ? 'Pick date' : w}</button>)}</div>
          {when === 'custom' && <div className="mt-2"><DatePicker label="Date" value={date} onChange={(v) => v && setDate(v)} /></div>}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit">Add task</Button>
        </div>
      </form>
    </dialog>
  )
}
