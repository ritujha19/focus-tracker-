import { useMemo, useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { relativeDay, toISO } from '../lib/date'
import { DEFAULT_QUERY, runQuery, type Query } from '../lib/taskQuery'
import { Button, Card, field } from '../components/ui'
import TaskRow from '../components/TaskRow'
import TaskEditor from '../components/TaskEditor'
import QuickAddDialog from '../components/QuickAddDialog'
import { useFocusLauncher } from '../timer'

export default function Tasks() {
  const { tasks, categories, projects, toggleDone } = useStore()
  const today = toISO(useNow())
  const [q, setQ] = useState<Query>(DEFAULT_QUERY)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const launch = useFocusLauncher()
  const results = useMemo(() => runQuery(tasks, q, today), [tasks, q, today])
  const set = <K extends keyof Query>(k: K, v: Query[K]) => setQ((s) => ({ ...s, [k]: v }))
  const changed = JSON.stringify(q) !== JSON.stringify(DEFAULT_QUERY)

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My Tasks</h1>
          <p className="mt-1 text-sm text-muted">Keep track of what needs your attention.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/agent" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:bg-bg"><Sparkles size={16} aria-hidden /> Task agent</Link>
          <Button onClick={() => setAdding(true)}><Plus size={18} aria-hidden /> Add task</Button>
        </div>
      </header>

      <Card className="space-y-4">
        <input type="search" value={q.text} onChange={(e) => set('text', e.target.value)} placeholder="Search titles, notes and steps" aria-label="Search tasks" className={field} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
          <select aria-label="Status" value={q.status} onChange={(e) => set('status', e.target.value as Query['status'])} className={field}>
            <option value="auto">Open (all when searching)</option><option value="open">Open only</option><option value="done">Done</option><option value="active">Open and done</option><option value="removed">Removed</option><option value="all">Everything</option>
          </select>
          <select aria-label="Category" value={q.categoryId} onChange={(e) => set('categoryId', e.target.value)} className={field}>
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {projects.length > 0 && (
            <select aria-label="Project" value={q.projectId} onChange={(e) => set('projectId', e.target.value)} className={field}>
              <option value="all">All projects</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <select aria-label="Priority" value={q.priority} onChange={(e) => set('priority', e.target.value as Query['priority'])} className={field}>
            <option value="all">Any priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
          </select>
          <select aria-label="When" value={q.when} onChange={(e) => set('when', e.target.value as Query['when'])} className={field}>
            <option value="any">Any date</option><option value="today">Today</option><option value="earlier">From earlier</option><option value="upcoming">Upcoming</option><option value="nodate">No date</option>
          </select>
          <select aria-label="Sort by" value={q.sort} onChange={(e) => set('sort', e.target.value as Query['sort'])} className={field}>
            <option value="date">Sort: scheduled date</option><option value="deadline">Sort: deadline</option><option value="priority">Sort: priority</option><option value="newest">Sort: newest</option><option value="title">Sort: A to Z</option>
          </select>
        </div>
        <div className="flex min-h-6 items-center justify-between gap-3 border-t border-line pt-3 text-sm">
          <p className="font-semibold text-muted">{results.length} task{results.length === 1 ? '' : 's'}</p>
          {changed && <button onClick={() => setQ(DEFAULT_QUERY)} className="font-semibold text-accent underline underline-offset-4">Reset filters</button>}
        </div>
      </Card>

      <Card>
        {results.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{tasks.length === 0 ? 'No tasks yet. Add your first one.' : 'No tasks match these filters.'}</p>
        ) : (
          <ul>
            {results.map((t) => (
              <TaskRow key={t.id} task={t} category={categories.find((c) => c.id === t.categoryId)} onToggle={toggleDone} onOpen={setEditingId} onFocus={launch}
                hint={t.scheduledDate ? (t.scheduledDate === today ? 'Today' : relativeDay(t.scheduledDate, today)) : undefined} />
            ))}
          </ul>
        )}
      </Card>

      {editingId && <TaskEditor key={editingId} taskId={editingId} onClose={() => setEditingId(null)} />}
      <QuickAddDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
