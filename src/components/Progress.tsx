import { useState } from 'react'
import type { CategoryId } from '../types'
import type { UserData } from '../hooks/useData'
import type { Prefs } from '../hooks/usePrefs'
import { CATEGORIES, DAY_NAMES } from '../data/schedule'
import { addDaysISO, dayIndexOf, formatLongDate, formatMinutes, parseISO, toISO, weekDatesOf } from '../lib/date'
import { dayItems, focusByCategory, periodItems, toCSV, totals } from '../lib/stats'

type Tab = 'week' | 'month' | 'calendar'
const card = 'rounded-3xl bg-white p-4 shadow-sm dark:bg-slate-900'
const mins = (sec: number) => formatMinutes(Math.round(sec / 60))
const short = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const navBtn = 'min-h-[44px] min-w-[44px] rounded-xl bg-slate-200 text-lg font-semibold hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700'

function monthDatesOf(iso: string) {
  const d = parseISO(iso)
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return Array.from({ length: n }, (_, i) => toISO(new Date(d.getFullYear(), d.getMonth(), i + 1)))
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className={card}>
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-extrabold">{value}</p>
      {sub && <p className="text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
    </div>
  )
}

function CategoryBars({ focus }: { focus: Partial<Record<CategoryId, number>> }) {
  const rows = (Object.entries(focus) as [CategoryId, number][]).sort((a, b) => b[1] - a[1])
  if (!rows.length) return <p className="text-sm text-slate-500 dark:text-slate-400">No timed sessions yet. Start a timer on a task and its focus time will show up here.</p>
  return (
    <ul className="space-y-3">
      {rows.map(([c, s]) => (
        <li key={c}>
          <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{CATEGORIES[c].label}</span><span>{mins(s)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className={`h-full rounded-full ${CATEGORIES[c].dot}`} style={{ width: `${(s / rows[0][1]) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Progress({ data, now, prefs }: { data: UserData; now: Date; prefs: Prefs }) {
  const todayISO = toISO(now)
  const [tab, setTab] = useState<Tab>('week')
  const [anchor, setAnchor] = useState(todayISO) // any date inside the period being viewed
  const [picked, setPicked] = useState(todayISO) // day selected in the calendar

  const dates = tab === 'week' ? weekDatesOf(parseISO(anchor)) : monthDatesOf(anchor)
  const items = periodItems(data, dates, todayISO, prefs)
  const t = totals(items)
  const perDay = dates.map((date) => ({ date, ...totals(dayItems(data, date, prefs)) }))
  const activeDays = perDay.filter((d) => d.done > 0 || d.focusSec > 0).length
  const maxSec = Math.max(60, ...perDay.map((d) => d.focusSec))

  const shift = (dir: 1 | -1) => {
    const d = parseISO(anchor)
    const next = tab === 'week' ? addDaysISO(anchor, 7 * dir) : toISO(new Date(d.getFullYear(), d.getMonth() + dir, 1))
    setAnchor(next); setPicked(next)
  }
  const label = tab === 'week' ? `${short(dates[0])} – ${short(dates[6])}` : parseISO(anchor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const exportWeek = () => {
    const rows = [['Date', 'Weekday', 'Task', 'Category', 'Planned minutes', 'Status', 'Focus minutes', 'Timer sessions finished', 'Note']]
    for (const date of dates) for (const i of dayItems(data, date, prefs)) {
      rows.push([date, DAY_NAMES[dayIndexOf(parseISO(date))], i.title, CATEGORIES[i.category].label, String(i.durationMin ?? ''),
        i.status === 'done' ? 'Completed' : i.status === 'skipped' ? 'Skipped' : 'Not completed', String(Math.round(i.focusSec / 60)), String(i.sessions), i.note ?? ''])
    }
    const url = URL.createObjectURL(new Blob(['\uFEFF' + toCSV(rows)], { type: 'text/csv;charset=utf-8' })) // BOM keeps Japanese text intact in Excel
    const a = document.createElement('a')
    a.href = url; a.download = `focus-week-${dates[0]}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const lead = dayIndexOf(parseISO(dates[0]))
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Progress</h1>

      <div role="tablist" className="grid grid-cols-3 gap-2">
        {([['week', 'This week'], ['month', 'Month'], ['calendar', 'Calendar']] as [Tab, string][]).map(([id, name]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setAnchor(todayISO); setPicked(todayISO) }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold ${tab === id ? 'bg-teal-600 text-white' : 'bg-white dark:bg-slate-900'}`}>{name}</button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} aria-label="Previous" className={navBtn}>‹</button>
        <p className="font-extrabold">{label}</p>
        <button onClick={() => shift(1)} aria-label="Next" className={navBtn}>›</button>
      </div>

      {tab !== 'calendar' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Tasks marked complete" value={`${t.done}/${t.planned}`} sub={`${t.pct}% completion`} />
            <Stat label="Focus time (timer running)" value={mins(t.focusSec)} />
            <Stat label="Timer sessions finished" value={t.sessions} sub="Timer reached zero" />
            {tab === 'week' ? <Stat label="Skipped tasks" value={t.skipped} /> : <Stat label="Active days" value={activeDays} sub={`of ${dates.length} days`} />}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            A finished timer is not a completed task, and a task can be completed without a timer. Completion % counts days up to today and uses your current timetable.
          </p>

          {tab === 'week' && (
            <section className={card} aria-label="Weekly activity">
              <h2 className="mb-3 font-extrabold">Focus time per day</h2>
              <div className="flex items-end gap-2">
                {perDay.map((d) => (
                  <div key={d.date} className="flex flex-1 flex-col items-center gap-1 text-xs">
                    <div className="flex h-32 w-full items-end">
                      <div className="w-full rounded-t-lg bg-teal-500 transition-[height] duration-500" style={{ height: `${(d.focusSec / maxSec) * 100}%`, minHeight: d.focusSec > 0 ? 4 : 0 }}
                        title={`${short(d.date)}: ${mins(d.focusSec)} focused`} />
                    </div>
                    <span className="text-slate-500 dark:text-slate-400">{Math.round(d.focusSec / 60)}m</span>
                    <span className="font-extrabold">{DAY_NAMES[dayIndexOf(parseISO(d.date))].slice(0, 3)}</span>
                    <span className="text-slate-500 dark:text-slate-400">{d.date > todayISO && d.done === 0 ? '–' : `${d.done}/${d.planned}`}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Bars: minutes focused. Under each day: tasks completed / planned.</p>
            </section>
          )}

          <section className={card} aria-label="Time per category">
            <h2 className="mb-3 font-extrabold">Focus time by category</h2>
            <CategoryBars focus={focusByCategory(items)} />
          </section>

          {tab === 'week' && <button onClick={exportWeek} className="min-h-[44px] rounded-xl bg-teal-600 px-5 text-sm font-semibold text-white hover:bg-teal-700">Export this week (CSV)</button>}
        </>
      )}

      {tab === 'calendar' && (
        <>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => <span key={i} className="py-1 font-semibold text-slate-500">{l}</span>)}
            {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
            {perDay.map((d) => {
              const past = d.date <= todayISO
              const cls = !past && d.done === 0 ? 'bg-white dark:bg-slate-900'
                : d.planned > 0 && d.done === d.planned ? 'bg-teal-600 text-white'
                : d.done > 0 ? 'bg-teal-200 text-teal-900 dark:bg-teal-500/30 dark:text-teal-100'
                : 'bg-slate-200 dark:bg-slate-800'
              return (
                <button key={d.date} onClick={() => setPicked(d.date)} aria-pressed={picked === d.date} aria-label={`${formatLongDate(parseISO(d.date))}: ${d.done} of ${d.planned} done`}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl ${cls} ${d.date === todayISO ? 'ring-2 ring-teal-600' : ''} ${picked === d.date ? 'outline outline-2 outline-offset-1 outline-slate-900 dark:outline-white' : ''}`}>
                  <span className="font-extrabold">{Number(d.date.slice(8))}</span>
                  <span className="text-[10px]">{past || d.done > 0 ? `${d.done}/${d.planned}` : ''}</span>
                </button>
              )
            })}
          </div>
          <section className={card} aria-label="Day details">
            <h2 className="mb-3 font-extrabold">{formatLongDate(parseISO(picked))}</h2>
            <ul className="space-y-3">
              {dayItems(data, picked, prefs).map((i) => (
                <li key={i.id} className="text-sm">
                  <p className="flex items-center gap-2 font-semibold"><span className={`h-2 w-2 rounded-full ${CATEGORIES[i.category].dot}`} />{i.title}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {i.status === 'done' ? 'Completed' : i.status === 'skipped' ? 'Skipped' : picked > todayISO ? 'Planned' : 'Not completed'}
                    {i.focusSec > 0 && ` · ${mins(i.focusSec)} focused`}
                    {i.sessions > 0 && ` · ${i.sessions} timer session${i.sessions === 1 ? '' : 's'} finished`}
                  </p>
                  {i.note && <p className="italic text-slate-500 dark:text-slate-400">{i.note}</p>}
                </li>
              ))}
              {dayItems(data, picked, prefs).length === 0 && <li className="text-sm text-slate-500">No tasks on this day.</li>}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
