import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { formatMinutes } from '../lib/date'
import { Button, Card, field } from './ui'
import WeekdayPicker, { weekdaySummary } from './WeekdayPicker'
import RuleDialog from './RuleDialog'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const time = 'min-h-[44px] rounded-xl border border-line bg-bg px-2 text-sm'

export default function RoutineTab() {
  const { settings, updateSettings, commitments, addCommitment, updateCommitment, deleteCommitment, rules, updateRule, categories } = useStore()
  const [editing, setEditing] = useState<string | null | undefined>(undefined) // undefined = closed, null = new rule

  const setHours = (i: number, patch: Partial<(typeof settings.workHours)[number]>) =>
    updateSettings({ workHours: settings.workHours.map((w, j) => (j === i ? { ...w, ...patch } : w)) })

  return (
    <div className="space-y-6">
      <Card title="Working hours">
        <p className="mb-3 text-sm text-muted">Your available time each day, used to show how much you have planned. Turn a day off for a rest day.</p>
        <ul className="space-y-2">
          {settings.workHours.map((w, i) => (
            <li key={DAYS[i]} className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-[44px] w-32 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5" checked={w.enabled} onChange={(e) => setHours(i, { enabled: e.target.checked })} /> {DAYS[i]}
              </label>
              <input type="time" value={w.start} disabled={!w.enabled} onChange={(e) => setHours(i, { start: e.target.value })} aria-label={`${DAYS[i]} start`} className={`${time} disabled:opacity-40`} />
              <span aria-hidden>–</span>
              <input type="time" value={w.end} disabled={!w.enabled} onChange={(e) => setHours(i, { end: e.target.value })} aria-label={`${DAYS[i]} end`} className={`${time} disabled:opacity-40`} />
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Fixed commitments and breaks" action={<Button variant="ghost" onClick={() => addCommitment({ title: 'New commitment', kind: 'commitment', weekdays: [0, 1, 2, 3, 4], start: '12:00', end: '13:00' })}><Plus size={16} /> Add</Button>}>
        <p className="mb-3 text-sm text-muted">Time blocks that repeat weekly. They reduce your available time and are never counted in task statistics.</p>
        {commitments.length === 0 && <p className="text-sm text-muted">None yet.</p>}
        <ul className="space-y-4">
          {commitments.map((c) => (
            <li key={c.id} className="space-y-2 rounded-xl border border-line p-3">
              <div className="flex gap-2">
                <input value={c.title} onChange={(e) => updateCommitment(c.id, { title: e.target.value })} aria-label="Name" className={field} />
                <button onClick={() => window.confirm(`Delete "${c.title}"?`) && deleteCommitment(c.id)} aria-label={`Delete ${c.title}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-bg"><Trash2 size={16} /></button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={c.kind} onChange={(e) => updateCommitment(c.id, { kind: e.target.value as 'commitment' | 'break' })} aria-label="Type" className={time}>
                  <option value="commitment">Commitment</option><option value="break">Break</option>
                </select>
                <input type="time" value={c.start} onChange={(e) => updateCommitment(c.id, { start: e.target.value })} aria-label="Start" className={time} />
                <span aria-hidden>–</span>
                <input type="time" value={c.end} onChange={(e) => updateCommitment(c.id, { end: e.target.value })} aria-label="End" className={time} />
              </div>
              <WeekdayPicker value={c.weekdays} onChange={(v) => updateCommitment(c.id, { weekdays: v })} />
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Repeating tasks" action={<Button variant="ghost" onClick={() => setEditing(null)}><Plus size={16} /> Add</Button>}>
        <p className="mb-3 text-sm text-muted">Each one creates real tasks for the next 4 weeks. Use different days for different routines.</p>
        {rules.length === 0 && <p className="text-sm text-muted">None yet.</p>}
        <ul className="divide-y divide-line">
          {rules.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={r.active} onChange={(e) => updateRule(r.id, { active: e.target.checked })} aria-label={`${r.title} active`} />
              <button onClick={() => setEditing(r.id)} className="min-h-[44px] min-w-0 flex-1 rounded-lg text-left hover:bg-bg" aria-label={`Edit ${r.title}`}>
                <span className={`block truncate font-semibold ${r.active ? '' : 'text-muted'}`}>{r.title}</span>
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: categories.find((c) => c.id === r.categoryId)?.color }} />
                  {weekdaySummary(r.weekdays)} · {formatMinutes(r.estimateMin)}{!r.active && ' · paused'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {editing !== undefined && <RuleDialog key={editing ?? 'new'} ruleId={editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}
