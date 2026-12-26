const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export const weekdaySummary = (v: number[]) => (v.length === 7 ? 'Every day' : v.length === 0 ? 'No days' : [...v].sort().map((i) => NAMES[i].slice(0, 3)).join(', '))

export default function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div role="group" aria-label="Weekdays" className="flex gap-1">
      {NAMES.map((n, i) => {
        const on = value.includes(i)
        return (
          <button type="button" key={n} aria-pressed={on} aria-label={n} onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}
            className={`min-h-[44px] min-w-0 flex-1 rounded-xl border text-sm font-semibold ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-bg'}`}>{LETTERS[i]}</button>
        )
      })}
    </div>
  )
}
