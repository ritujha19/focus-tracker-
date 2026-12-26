import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { ProjectStatus } from '../types'
import { Button, field } from './ui'
import DatePicker from './DatePicker'

const STATUS: { id: ProjectStatus; label: string }[] = [{ id: 'active', label: 'Active' }, { id: 'paused', label: 'On hold' }, { id: 'completed', label: 'Completed' }]

/** Mount to open. projectId = null creates a new project. */
export default function ProjectDialog({ projectId, onClose, onDeleted }: { projectId: string | null; onClose: () => void; onDeleted?: () => void }) {
  const { projects, addProject, updateProject, deleteProject } = useStore()
  const p = projects.find((x) => x.id === projectId)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal() }, [])
  const [name, setName] = useState(p?.name ?? '')
  const [description, setDescription] = useState(p?.description ?? '')
  const [startDate, setStartDate] = useState(p?.startDate ?? '')
  const [targetDate, setTargetDate] = useState(p?.targetDate ?? '')
  const [status, setStatus] = useState<ProjectStatus>(p?.status ?? 'active')

  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const data = { name: name.trim(), description: description.trim() || undefined, startDate: startDate || undefined, targetDate: targetDate || undefined, status }
    if (!data.name) return
    if (p) updateProject(p.id, data); else addProject(data)
    onClose()
  }
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="pd-title"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      <form onSubmit={save} className="space-y-4 p-5">
        <h2 id="pd-title" className="text-lg font-extrabold">{p ? 'Edit project' : 'New project'}</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" aria-label="Project name" className={field} required />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Description" aria-label="Description" className={`${field} py-2`} />
        <DatePicker label="Start date" value={startDate} onChange={setStartDate} clearable />
        <DatePicker label="Target date" value={targetDate} onChange={setTargetDate} clearable />
        <label className="block text-sm">Status
          <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={`${field} mt-1`}>{STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          {p ? <button type="button" onClick={() => { if (window.confirm('Delete this project? Its tasks stay, but are no longer in a project.')) { deleteProject(p.id); onClose(); onDeleted?.() } }} className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-rose-600 hover:bg-bg dark:text-rose-300">Delete</button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></div>
        </div>
      </form>
    </dialog>
  )
}
