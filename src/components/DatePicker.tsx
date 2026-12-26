import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addDaysISO, dayIndexOf, parseISO, toISO } from '../lib/date'

interface Props { value: string; onChange: (iso: string) => void; label?: string; min?: string; clearable?: boolean }

const fmt = (iso: string) => parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** A calendar you can see and tap. It opens in place (no popup), so it also works inside dialogs and on phones. */
export default function DatePicker({ value, onChange, label, min, clearable }: Props) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => { const b = value ? parseISO(value) : new Date(); return new Date(b.getFullYear(), b.getMonth(), 1) })
  const today = toISO(new Date())
  const tomorrow = addDaysISO(today, 1)
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const blocked = (iso: string) => !!min && iso < min

  const toggle = () => {
    if (!open) { const b = value ? parseISO(value) : new Date(); setMonth(new Date(b.getFullYear(), b.getMonth(), 1)) }
    setOpen((o) => !o)
  }
  const pick = (iso: string) => { onChange(iso); setOpen(false) }
  const step = 'flex h-11 w-11 items-center justify-center rounded-xl hover:bg-bg'

  return (
    <div className="text-sm">
      {label && <p className="mb-1">{label}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={toggle} aria-expanded={open} aria-label={`${label ?? 'Date'}: ${value ? fmt(value) : 'none'}. Open calendar`}
          className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-line bg-bg px-3 text-left">
          <CalendarDays size={16} aria-hidden className="shrink-0 text-accent" />
          <span className={value ? '' : 'text-muted'}>{value ? fmt(value) : 'Pick a date'}</span>
        </button>
        {clearable && value && <button type="button" onClick={() => { onChange(''); setOpen(false) }} className="min-h-[44px] rounded-xl px-3 font-semibold text-accent">Clear</button>}
      </div>

      {open && (
        <div role="group" aria-label="Choose a date" className="mt-2 w-full max-w-[19.5rem] rounded-2xl border border-line bg-surface p-3">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className={step}><ChevronLeft size={18} /></button>
            <p className="font-bold">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
            <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className={step}><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {LETTERS.map((l, i) => <span key={i} className="py-1 text-xs font-semibold text-muted">{l}</span>)}
            {Array.from({ length: dayIndexOf(month) }, (_, i) => <span key={`b${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const iso = toISO(new Date(month.getFullYear(), month.getMonth(), i + 1))
              const selected = iso === value
              return (
                <button type="button" key={iso} disabled={blocked(iso)} onClick={() => pick(iso)} aria-pressed={selected} aria-label={fmt(iso)}
                  className={`h-10 rounded-lg text-sm font-semibold disabled:opacity-30 ${selected ? 'bg-accent text-accent-ink' : 'hover:bg-bg'} ${iso === today && !selected ? 'ring-2 ring-accent' : ''}`}>{i + 1}</button>
              )
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={blocked(today)} onClick={() => pick(today)} className="min-h-[44px] flex-1 rounded-xl border border-line font-semibold hover:bg-bg disabled:opacity-40">Today</button>
            <button type="button" disabled={blocked(tomorrow)} onClick={() => pick(tomorrow)} className="min-h-[44px] flex-1 rounded-xl border border-line font-semibold hover:bg-bg disabled:opacity-40">Tomorrow</button>
          </div>
        </div>
      )}
    </div>
  )
}
