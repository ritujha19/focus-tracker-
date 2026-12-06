export type CategoryId =
  | 'japanese' | 'javascript' | 'hackathon' | 'tech'
  | 'japanCourse' | 'academic' | 'proposal' | 'personal'

export interface Task {
  id: string
  title: string
  category: CategoryId
  /** Minutes. null = untimed (e.g. "Rest and Personal Time"). */
  durationMin: number | null
  note?: string      // filled in from that day's record
  oneTime?: boolean  // true = belongs to one date only
}

/** 0 = Monday ... 6 = Sunday (not JS's Sunday-first getDay()). */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type View = 'dashboard' | 'week' | 'progress' | 'hackathon'
