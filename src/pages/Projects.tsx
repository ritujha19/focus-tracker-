import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { daysUntil, projectStats } from '../lib/projects'
import { parseISO, toISO } from '../lib/date'
import { Button } from '../components/ui'
import ProjectDialog from '../components/ProjectDialog'

export const STATUS_LABEL = { active: 'Active', paused: 'On hold', completed: 'Completed' }
const ORDER = { active: 0, paused: 1, completed: 2 }

export function TargetText({ iso, today }: { iso?: string; today: string }) {
  if (!iso) return null
  const n = daysUntil(iso, today)
  const date = parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  return <span>Target {date}{n > 0 ? ` · ${n} day${n === 1 ? '' : 's'} left` : n === 0 ? ' · today' : ''}</span>
}

export default function Projects() {
  const { projects, tasks, sessions } = useStore()
  const today = toISO(useNow())
  const [creating, setCreating] = useState(false)
  const sorted = [...projects].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name))

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Projects</h1>
        <Button onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> New project</Button>
      </header>
      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-semibold">No projects yet</p>
          <p className="mb-4 text-sm text-muted">Group related tasks to track a goal, a course or a piece of work.</p>
          <Button onClick={() => setCreating(true)}>Create a project</Button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {sorted.map((p) => {
            const st = projectStats(p, tasks, sessions)
            return (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold">{p.name}</h2>
                    <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-xs font-semibold">{STATUS_LABEL[p.status]}</span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${st.pct}%` }} /></div>
                  <p className="mt-2 text-sm text-muted">{st.done}/{st.total} tasks · {st.pct}%</p>
                  <p className="text-xs text-muted"><TargetText iso={p.targetDate} today={today} /></p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {creating && <ProjectDialog projectId={null} onClose={() => setCreating(false)} />}
    </div>
  )
}
