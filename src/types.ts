export type CategoryId =
  | 'japanese' | 'javascript' | 'portfolio' | 'tech'
  | 'japanCourse' | 'academic' | 'proposal' | 'personal'

export interface Task {
  id: string
  title: string
  category: CategoryId
  /** Minutes. null = untimed (e.g. "Rest and Personal Time"). */
  durationMin: number | null
}

/** 0 = Monday ... 6 = Sunday (not JS's Sunday-first getDay()). */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type View = 'dashboard' | 'week'
