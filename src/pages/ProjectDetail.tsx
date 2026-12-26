import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { useFocusLauncher } from '../timer'
import { projectStats } from '../lib/projects'
import { formatMinutes, relativeDay, toISO } from '../lib/date'
import { fmtSec } from '../lib/sessionStats'
import { compareInDay } from '../lib/planner'
import { Button, Card, StatCard } from '../components/ui'
import TaskRow from '../components/TaskRow'
import TaskEditor from '../components/TaskEditor'
import QuickAddDialog from '../components/QuickAddDialog'
import ProjectDialog from '../components/ProjectDialog'
import { STATUS_LABEL, TargetText } from './Projects'

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const { projects, tasks, sessions, categories, toggleDone, updateProject } = useStore()
  const today = toISO(useNow())
  const launch = useFocusLauncher()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editingTask, setEditingTask] = useState<string | null>(null)
  const p = projects.find((x) => x.id === id)

  if (!p) return <div className="space-y-3"><p>This project was not found.</p><Link to="/projects" className="font-semibold text-accent underline">Back to projects</Link></div>
  const st = projectStats(p, tasks, sessions)
  const open = st.tasks.filter((t) => t.status === 'open').sort((a, b) => (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999') || compareInDay(a, b))
  const done = st.tasks.filter((t) => t.status === 'done')
  const row = (t: typeof open[number]) => (
    <TaskRow key={t.id} task={t} category={categories.find((c) => c.id === t.categoryId)} onToggle={toggleDone} onOpen={setEditingTask} onFocus={launch}
      hint={t.scheduledDate ? (t.scheduledDate === today ? 'Today' : relativeDay(t.scheduledDate, today)) : undefined} />
  )

  return (
    <div className="space-y-6">
      <Link to="/projects" className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} aria-hidden /> Projects</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{p.name}</h1>
          <p className="text-sm text-muted"><span className="font-semibold">{STATUS_LABEL[p.status]}</span> · <TargetText iso={p.targetDate} today={today} /></p>
          {p.description && <p className="mt-2 max-w-prose text-sm">{p.description}</p>}
        </div>
        <div className="flex gap-2">
          {p.status !== 'completed' && <Button variant="ghost" onClick={() => updateProject(p.id, { status: 'completed' })}>Mark completed</Button>}
          {p.status === 'completed' && <Button variant="ghost" onClick={() => updateProject(p.id, { status: 'active' })}>Reopen</Button>}
          <Button variant="ghost" onClick={() => setEditing(true)}><Pencil size={16} aria-hidden /> Edit</Button>
        </div>
      </header>

      <Card>
        <div className="flex items-baseline justify-between"><p className="font-bold">Progress</p><p className="text-2xl font-extrabold tabular-nums">{st.pct}%</p></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={st.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${st.pct}%` }} /></div>
        <p className="mt-2 text-xs text-muted">Based on tasks completed. Time spent is shown separately below.</p>
      </Card>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Tasks done" value={`${st.done}/${st.total}`} />
        <StatCard label="Planned time" value={formatMinutes(st.plannedMin)} sub="estimates" />
        <StatCard label="Focus time" value={fmtSec(st.focusSec)} sub="from the timer" />
      </div>

      <Card title="Tasks" action={<Button variant="ghost" onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> Add task</Button>}>
        {open.length === 0 ? <p className="text-sm text-muted">{st.total === 0 ? 'No tasks yet. Add the first step.' : 'Nothing open. Nice work.'}</p> : <ul>{open.map(row)}</ul>}
        {done.length > 0 && <details className="mt-3"><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold">Completed ({done.length})</summary><ul>{done.map(row)}</ul></details>}
      </Card>

      {editing && <ProjectDialog projectId={p.id} onClose={() => setEditing(false)} onDeleted={() => navigate('/projects')} />}
      {editingTask && <TaskEditor key={editingTask} taskId={editingTask} onClose={() => setEditingTask(null)} />}
      <QuickAddDialog open={adding} projectId={p.id} onClose={() => setAdding(false)} />
    </div>
  )
}
