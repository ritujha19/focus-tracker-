import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { formatMinutes, toISO } from '../lib/date'
import { bucketsFor, bucketStats, focusByCategory, movedOften, type Range } from '../lib/insights'
import { Card, StatCard } from '../components/ui'

// Mid-tone colours that read on both the light and dark theme.
const BLUE = '#5170F0', GREY = '#A1A09A'
const tooltip = { contentStyle: { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, color: 'rgb(var(--ink))' }, labelStyle: { color: 'rgb(var(--ink))' }, cursor: { fill: 'currentColor', fillOpacity: 0.08 } }
const axis = { tick: { fill: 'currentColor', fontSize: 12 }, stroke: 'currentColor', strokeOpacity: 0.3 }

function Chart({ title, note, children, empty }: { title: string; note?: string; children: ReactNode; empty?: boolean }) {
  return (
    <Card title={title}>
      {empty ? <p className="py-8 text-center text-sm text-muted">No data in this period yet.</p> : <div className="h-60 text-muted">{children}</div>}
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </Card>
  )
}

export default function Insights() {
  const { tasks, sessions, events, categories } = useStore()
  const now = useNow()
  const today = toISO(now)
  const [range, setRange] = useState<Range>('week')

  const data = useMemo(() => {
    const buckets = bucketsFor(range, now)
    const stats = buckets.map((b) => bucketStats(b, tasks, sessions, today))
    const sum = (k: 'plannedPast' | 'donePast' | 'focusMin' | 'finished') => stats.reduce((s, x) => s + x[k], 0)
    return { stats, cat: focusByCategory(buckets.flatMap((b) => b.dates), tasks, sessions), plannedPast: sum('plannedPast'), donePast: sum('donePast'), focusMin: sum('focusMin'), finished: sum('finished') }
  }, [range, now, tasks, sessions, today])

  const hasTasks = data.stats.some((s) => s.planned > 0)
  const hasTime = data.stats.some((s) => s.focusMin > 0)
  const catRows = data.cat.map((c) => ({ name: c.key === 'none' ? 'No task' : categories.find((x) => x.id === c.key)?.name ?? 'Other', minutes: c.minutes, fill: c.key === 'none' ? GREY : categories.find((x) => x.id === c.key)?.color ?? GREY }))
  const moved = useMemo(() => movedOften(events, tasks), [events, tasks])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Insights</h1>
      <div role="tablist" className="grid max-w-md grid-cols-3 gap-2">
        {([['week', 'This week'], ['month', 'This month'], ['12w', '12 weeks']] as [Range, string][]).map(([id, name]) => (
          <button key={id} role="tab" aria-selected={range === id} onClick={() => setRange(id)}
            className={`min-h-[44px] rounded-xl border text-sm font-semibold ${range === id ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'}`}>{name}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Tasks completed" value={`${data.donePast}/${data.plannedPast}`} sub="planned up to today" />
        <StatCard label="Completion rate" value={data.plannedPast ? `${Math.round((data.donePast / data.plannedPast) * 100)}%` : '–'} sub="of tasks planned so far" />
        <StatCard label="Focus time" value={formatMinutes(data.focusMin)} sub="time the timer ran" />
        <StatCard label="Sessions finished" value={data.finished} sub="timer reached zero" />
      </div>
      <p className="text-xs text-muted">Tasks completed and time spent are tracked separately. A finished timer is not a completed task, and a task can be completed without the timer.</p>

      <Chart title="Tasks planned and completed" empty={!hasTasks}>
        <ResponsiveContainer><BarChart data={data.stats}><CartesianGrid stroke="currentColor" strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tooltip} /><Legend />
          <Bar dataKey="planned" name="Planned" fill={GREY} radius={[4, 4, 0, 0]} /><Bar dataKey="done" name="Completed" fill={BLUE} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
      </Chart>

      <Chart title="Completion trend" note="Percent of planned tasks completed. Days that haven't happened yet are left out." empty={!data.stats.some((s) => s.rate !== null)}>
        <ResponsiveContainer><LineChart data={data.stats}><CartesianGrid stroke="currentColor" strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis domain={[0, 100]} unit="%" {...axis} /><Tooltip {...tooltip} formatter={(v) => [`${v}%`, 'Completion']} />
          <Line type="monotone" dataKey="rate" name="Completion" stroke={BLUE} strokeWidth={2} dot={{ r: 3, fill: BLUE }} connectNulls /></LineChart></ResponsiveContainer>
      </Chart>

      <Chart title="Planned time and focus time" note="Planned = the estimates on your tasks. Focus = minutes the timer actually ran." empty={!hasTasks && !hasTime}>
        <ResponsiveContainer><BarChart data={data.stats}><CartesianGrid stroke="currentColor" strokeOpacity={0.15} vertical={false} /><XAxis dataKey="label" {...axis} /><YAxis unit="m" {...axis} /><Tooltip {...tooltip} formatter={(v) => `${v} min`} /><Legend />
          <Bar dataKey="plannedMin" name="Planned" fill={GREY} radius={[4, 4, 0, 0]} /><Bar dataKey="focusMin" name="Focused" fill={BLUE} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
      </Chart>

      <Chart title="Focus time by category" empty={catRows.length === 0}>
        <ResponsiveContainer><BarChart data={catRows} layout="vertical" margin={{ left: 16 }}><CartesianGrid stroke="currentColor" strokeOpacity={0.15} horizontal={false} /><XAxis type="number" unit="m" {...axis} /><YAxis type="category" dataKey="name" width={110} {...axis} /><Tooltip {...tooltip} formatter={(v) => `${v} min`} />
          <Bar dataKey="minutes" name="Focus" radius={[0, 4, 4, 0]}>{catRows.map((r) => <Cell key={r.name} fill={r.fill} />)}</Bar></BarChart></ResponsiveContainer>
      </Chart>

      <Card title="Tasks that have moved often">
        {moved.length === 0 ? <p className="text-sm text-muted">No task has been pushed back more than once. </p> : (
          <>
            <ul className="divide-y divide-line">{moved.map(({ task, n }) => (
              <li key={task.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0 truncate font-semibold">{task.title}</span><span className="shrink-0 text-muted">moved {n} times · {task.status === 'done' ? 'done' : 'open'}</span></li>
            ))}</ul>
            <p className="mt-3 text-xs text-muted">If a task keeps moving, it may help to split it into smaller steps or shorten its estimate.</p>
          </>
        )}
      </Card>
    </div>
  )
}
