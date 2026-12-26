import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../store'
import { useNow } from '../lib/useNow'
import { addDaysISO, dayIndexOf, formatMinutes, parseISO, toISO, weekDatesOf } from '../lib/date'
import { availableMin, commitmentsOn, plannedMin, sortDay } from '../lib/planner'
import { Button, Card } from '../components/ui'
import TaskRow from '../components/TaskRow'
import TaskEditor from '../components/TaskEditor'
import QuickAddDialog from '../components/QuickAddDialog'
import RoutineTab from '../components/RoutineTab'

type View = 'day' | 'week' | 'month' | 'routine'
const longDay = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'long' })
const shortDate = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function DaySection({ date, today, onAdd, onOpen }: { date: string; today: string; onAdd: (d: string) => void; onOpen: (id: string) => void }) {
  const { tasks, categories, commitments, settings, toggleDone, placeTask } = useStore()
  const [over, setOver] = useState(false)
  const list = sortDay(tasks.filter((t) => t.scheduledDate === date && t.status !== 'removed'))
  const wd = dayIndexOf(parseISO(date))
  const fixed = commitmentsOn(commitments, wd)
  const working = settings.workHours[wd].enabled
  const planned = plannedMin(list)
  const avail = availableMin(settings.workHours[wd], fixed)
  const moveDays = Array.from({ length: 14 }, (_, i) => addDaysISO(today, i)).filter((d) => d !== date)

  // Dragging works with a mouse. The arrow buttons and "Move to" menu work everywhere, including phones.
  const drop = (e: React.DragEvent, beforeId?: string) => {
    e.preventDefault(); e.stopPropagation(); setOver(false)
    const id = e.dataTransfer.getData('text/plain')
    if (id && id !== beforeId) placeTask(id, date, beforeId)
  }

  return (
    <Card className={over ? 'ring-2 ring-accent' : ''}>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }} onDrop={(e) => drop(e)}>
        <h2 className="flex flex-wrap items-baseline gap-2 font-bold">
          {longDay(date)} <span className="font-normal text-muted">{shortDate(date)}</span>
          {date === today && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-ink">Today</span>}
        </h2>
        <p className="text-sm text-muted">{formatMinutes(planned)} planned{working ? ` · ${formatMinutes(avail)} available` : ' · not a working day'}</p>
        {working && avail > 0 && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.min(100, (planned / avail) * 100)}%` }} /></div>
        )}
        {working && planned > avail && <p className="mt-2 text-sm">Planned time is {formatMinutes(planned - avail)} above your available time. You could move a task to another day.</p>}

        {fixed.length > 0 && (
          <ul className="mt-3 space-y-1 border-l-2 border-line pl-3 text-sm text-muted">
            {fixed.map((c) => (
              <li key={c.id} className="flex flex-wrap gap-x-3"><span className="tabular-nums">{c.start}–{c.end}</span><span>{c.title}</span>{c.kind === 'break' && <span className="rounded-full bg-line px-2 text-xs">Break</span>}</li>
            ))}
          </ul>
        )}

        <ul className="mt-3">
          {list.map((t, i) => (
            <TaskRow key={t.id} task={t} category={categories.find((c) => c.id === t.categoryId)} onToggle={toggleDone} onOpen={onOpen}
              liProps={{ draggable: true, onDragStart: (e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move' }, onDragOver: (e) => e.preventDefault(), onDrop: (e) => drop(e, t.id) }}
              actions={
                <div className="flex w-full flex-wrap items-center gap-1 pb-1 pl-14">
                  <button disabled={i === 0} onClick={() => placeTask(t.id, date, list[i - 1].id)} aria-label={`Move ${t.title} up`} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-bg disabled:opacity-30"><ArrowUp size={16} /></button>
                  <button disabled={i === list.length - 1} onClick={() => placeTask(t.id, date, list[i + 2]?.id)} aria-label={`Move ${t.title} down`} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-bg disabled:opacity-30"><ArrowDown size={16} /></button>
                  <select value="" onChange={(e) => e.target.value && placeTask(t.id, e.target.value)} aria-label={`Move ${t.title} to another day`} className="min-h-[44px] rounded-xl border border-line bg-bg px-2 text-sm">
                    <option value="">Move to…</option>
                    {moveDays.map((d) => <option key={d} value={d}>{longDay(d).slice(0, 3)} {shortDate(d)}</option>)}
                  </select>
                </div>
              } />
          ))}
          {list.length === 0 && <li className="py-3 text-sm text-muted">Nothing planned. Drop a task here or add one.</li>}
        </ul>
        <Button variant="ghost" className="mt-2" onClick={() => onAdd(date)}><Plus size={16} aria-hidden /> Add task</Button>
      </div>
    </Card>
  )
}

export default function Schedule() {
  const { tasks, commitments, settings } = useStore()
  const now = useNow()
  const today = toISO(now)
  const [view, setView] = useState<View>('day')
  const [date, setDate] = useState(today)
  const [addDate, setAddDate] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const shift = (dir: 1 | -1) => {
    const d = parseISO(date)
    setDate(view === 'day' ? addDaysISO(date, dir) : view === 'week' ? addDaysISO(date, 7 * dir) : toISO(new Date(d.getFullYear(), d.getMonth() + dir, 1)))
  }
  const week = weekDatesOf(parseISO(date))
  const first = parseISO(date)
  const monthDates = Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, i) => toISO(new Date(first.getFullYear(), first.getMonth(), i + 1)))
  const label = view === 'day' ? parseISO(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    : view === 'week' ? `${shortDate(week[0])} – ${shortDate(week[6])}` : parseISO(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const nav = 'min-h-[44px] min-w-[44px] rounded-xl bg-line/60 hover:bg-line flex items-center justify-center'
  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My Schedule</h1>
        <p className="mt-1 text-sm text-muted">Plan your time and make room for what matters.</p>
      </header>

      <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-sm">
        {([['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['routine', 'Routine']] as [View, string][]).map(([id, name]) => (
          <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${view === id ? 'bg-accent text-accent-ink shadow-sm' : 'text-muted hover:bg-bg hover:text-ink'}`}>{name}</button>
        ))}
      </div>

      {view === 'routine' ? <RoutineTab /> : (
        <>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3 py-3 shadow-sm sm:px-4">
            <button onClick={() => shift(-1)} aria-label="Previous" className={nav}><ChevronLeft size={20} /></button>
            <div className="text-center">
              <p className="font-extrabold">{label}</p>
              {date !== today && <button onClick={() => setDate(today)} className="mt-0.5 text-sm font-semibold text-accent underline underline-offset-4">Back to today</button>}
            </div>
            <button onClick={() => shift(1)} aria-label="Next" className={nav}><ChevronRight size={20} /></button>
          </div>

          {view === 'day' && <DaySection date={date} today={today} onAdd={setAddDate} onOpen={setEditingId} />}
          {view === 'week' && <div className="space-y-4">{week.map((d) => <DaySection key={d} date={d} today={today} onAdd={setAddDate} onOpen={setEditingId} />)}</div>}
          {view === 'month' && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => <span key={i} className="py-1 font-semibold text-muted">{l}</span>)}
                {Array.from({ length: dayIndexOf(parseISO(monthDates[0])) }, (_, i) => <span key={`b${i}`} />)}
                {monthDates.map((d) => {
                  const wd = dayIndexOf(parseISO(d))
                  const list = tasks.filter((t) => t.scheduledDate === d && t.status !== 'removed')
                  const over = settings.workHours[wd].enabled && plannedMin(list) > availableMin(settings.workHours[wd], commitmentsOn(commitments, wd))
                  return (
                    <button key={d} onClick={() => { setDate(d); setView('day') }} aria-label={`${longDay(d)} ${shortDate(d)}: ${list.length} tasks`}
                      className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border ${d === today ? 'border-accent' : 'border-line'} ${settings.workHours[wd].enabled ? 'bg-surface' : 'bg-bg'}`}>
                      <span className="font-extrabold">{Number(d.slice(8))}</span>
                      <span className="text-[10px] text-muted">{list.length ? `${list.length} task${list.length === 1 ? '' : 's'}` : ''}</span>
                      {over && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label="Planned above available time" />}
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-muted">Tap a day to open it. An amber dot means planned time is above available time.</p>
            </>
          )}
        </>
      )}

      {editingId && <TaskEditor key={editingId} taskId={editingId} onClose={() => setEditingId(null)} />}
      <QuickAddDialog open={addDate !== null} initialDate={addDate ?? undefined} onClose={() => setAddDate(null)} />
    </div>
  )
}
