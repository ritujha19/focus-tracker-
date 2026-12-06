import { useState } from 'react'
import type { CategoryId } from '../types'
import { CATEGORIES } from '../data/schedule'
import type { TaskInput } from '../hooks/useData'

interface Props { dayName: string; onAdd: (input: TaskInput, repeat: boolean) => void }

const field = 'min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-900'

export default function AddTaskForm({ dayName, onAdd }: Props) {
  const [title, setTitle] = useState('')
  const [mins, setMins] = useState('30')
  const [cat, setCat] = useState<CategoryId>('personal')
  const [repeat, setRepeat] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    const n = parseInt(mins, 10)
    onAdd({ title: t, category: cat, durationMin: n > 0 ? n : null }, repeat)
    setTitle('')
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900" aria-label="Add task">
      <h2 className="font-extrabold">Add a task to {dayName}</h2>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task name" aria-label="Task name" className={field} />
      <div className="grid grid-cols-2 gap-3">
        <input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} placeholder="Minutes" aria-label="Duration in minutes" className={field} />
        <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId)} aria-label="Category" className={field}>
          {Object.entries(CATEGORIES).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
        </select>
      </div>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-5 w-5" />
        Repeat every {dayName} (otherwise just this one day)
      </label>
      <button type="submit" className="min-h-[44px] rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700">Add task</button>
    </form>
  )
}
