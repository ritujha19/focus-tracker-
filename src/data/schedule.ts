import type { CategoryId, DayIndex, Task } from '../types'

// Full class strings (no string-building) so Tailwind can detect them.
export const CATEGORIES: Record<CategoryId, { label: string; dot: string; chip: string }> = {
  japanese:    { label: 'Japanese Learning',  dot: 'bg-rose-500',    chip: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200' },
  javascript:  { label: 'JavaScript Practice',         dot: 'bg-amber-500',   chip: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' },
  hackathon:   { label: 'Hackathon Development',         dot: 'bg-violet-500',  chip: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200' },
  tech:        { label: 'Technology Research',dot: 'bg-sky-500',     chip: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200' },
  japanCourse: { label: 'Japan Course Research', dot: 'bg-teal-500', chip: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200' },
  academic:    { label: 'Academic Research',  dot: 'bg-indigo-500',  chip: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200' },
  proposal:    { label: 'Research Proposal',  dot: 'bg-orange-500',  chip: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200' },
  personal:    { label: 'Personal Tasks',           dot: 'bg-slate-400',   chip: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' },
}

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// Shorthand row: [title, category, minutes]
type Row = [string, CategoryId, number | null]

function day(d: number, rows: Row[]): Task[] {
  return rows.map(([title, category, durationMin], i) => ({
    id: `d${d}-t${i}`, // stable id: day + position
    title, category, durationMin,
  }))
}

// Index 0 = Monday. This is the *template*; later stages copy it
// into user data so edits never change the predefined schedule.
export const DEFAULT_SCHEDULE: Record<DayIndex, Task[]> = {
  0: day(0, [['Japanese Learning', 'japanese', 60], ['JavaScript Practice', 'javascript', 75], ['Technology Research', 'tech', 75], ['Research Proposal Preparation', 'proposal', 60]]),
  1: day(1, [['Japanese Learning', 'japanese', 60], ['Hackathon Project Development', 'hackathon', 75], ['Japan Course Research', 'japanCourse', 75], ['JavaScript Practice', 'javascript', 60]]),
  2: day(2, [['Japanese Learning', 'japanese', 60], ['JavaScript Practice', 'javascript', 75], ['Technology Research', 'tech', 75], ['Academic Research', 'academic', 60]]),
  3: day(3, [['Japanese Learning', 'japanese', 60], ['Hackathon Project Development', 'hackathon', 75], ['Japan University Research', 'japanCourse', 75], ['Research Proposal Preparation', 'proposal', 60]]),
  4: day(4, [['Japanese Learning', 'japanese', 60], ['JavaScript Practice', 'javascript', 75], ['Technology Research', 'tech', 75], ['Course Comparison', 'japanCourse', 60]]),
  5: day(5, [['Japanese Revision', 'japanese', 60], ['JavaScript Project Practice', 'javascript', 75], ['Hackathon Project Development', 'hackathon', 75], ['Research Proposal Preparation', 'proposal', 60]]),
  6: day(6, [['Japanese Revision', 'japanese', 30], ['Weekly Planning', 'personal', 30], ['Rest and Personal Time', 'personal', null]]),
}
