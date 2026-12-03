import type { DayIndex, Task } from '../types'
import { DAY_NAMES } from '../data/schedule'

interface Props {
  schedule: Record<DayIndex, Task[]>
  doneIds: Set<string>
  todayIdx: DayIndex
  selectedIdx: DayIndex
  onSelect: (d: DayIndex) => void
}

export default function WeekStrip({ schedule, doneIds, todayIdx, selectedIdx, onSelect }: Props) {
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="tablist" aria-label="Weekly overview">
      {DAY_NAMES.map((name, i) => {
        const idx = i as DayIndex
        const tasks = schedule[idx]
        const done = tasks.filter((t) => doneIds.has(t.id)).length
        const selected = idx === selectedIdx
        return (
          <button
            key={name}
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(idx)}
            className={`flex min-h-[64px] flex-col items-center justify-center rounded-xl border-2 px-1 py-2 text-xs transition-colors ${
              selected ? 'border-teal-600 bg-teal-600 text-white' : 'border-transparent bg-white dark:bg-slate-900'
            }`}
          >
            <span className="font-extrabold">{name.slice(0, 3)}</span>
            <span className={selected ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'}>{done}/{tasks.length}</span>
            {idx === todayIdx && <span className={`mt-1 h-1.5 w-1.5 rounded-full ${selected ? 'bg-white' : 'bg-teal-600'}`} aria-label="Today" />}
          </button>
        )
      })}
    </div>
  )
}
