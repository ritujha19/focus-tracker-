export type Priority = 'low' | 'medium' | 'high'
export type TaskStatus = 'open' | 'done' | 'removed'
export type ProjectStatus = 'active' | 'paused' | 'completed'
export type ThemeChoice = 'light' | 'dark' | 'system'
export type SessionKind = 'focus' | 'shortBreak' | 'longBreak'
export type TaskEventType = 'created' | 'completed' | 'reopened' | 'removed' | 'restored' | 'postponed' | 'rescheduled'

export interface Category {
  id: string
  name: string
  color: string
}

export interface Subtask {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: string
  title: string
  description?: string
  categoryId: string
  priority: Priority
  estimateMin: number
  status: TaskStatus
  createdAt: string
  scheduledDate?: string
  deadline?: string
  projectId?: string
  subtasks: Subtask[]
  completedAt?: string
  order?: number
  restartedFrom?: string
  ruleId?: string
  ruleDate?: string
}

export type NewTask = Omit<Task, 'id' | 'status' | 'createdAt' | 'completedAt' | 'subtasks'> & { subtasks?: Subtask[] }
export type TaskPatch = Partial<Omit<Task, 'id' | 'createdAt'>>

export interface TaskEvent {
  id: string
  taskId: string
  at: string
  type: TaskEventType
  fromDate?: string
  toDate?: string
}

export interface FocusSession {
  id: string
  taskId?: string
  kind: SessionKind
  startedAt: string
  endedAt: string
  plannedSec: number
  actualSec: number
  reachedZero: boolean
}

export interface Project {
  id: string
  name: string
  description?: string
  startDate?: string
  targetDate?: string
  status: ProjectStatus
  createdAt: string
}

export interface WorkHours {
  enabled: boolean
  start: string
  end: string
}

export interface Commitment {
  id: string
  title: string
  kind: 'commitment' | 'break'
  weekdays: number[]
  start: string
  end: string
}

export interface RecurringRule {
  id: string
  title: string
  categoryId: string
  priority: Priority
  estimateMin: number
  weekdays: number[]
  startDate: string
  endDate?: string
  active: boolean
}

export interface RestartDecision {
  id: string
  action: 'move' | 'later' | 'remove'
  date?: string
}

export interface Settings {
  name: string
  theme: ThemeChoice
  defaultFocusMin: number
  workHours: WorkHours[]
  showProjects: boolean
  pomodoro: boolean
  shortBreakMin: number
  longBreakMin: number
  longBreakEvery: number
  soundOn: boolean
}

export interface Snapshot {
  tasks: Task[]
  categories: Category[]
  events: TaskEvent[]
  sessions: FocusSession[]
  rules: RecurringRule[]
  commitments: Commitment[]
  projects: Project[]
  settings: Partial<Settings>
}

export type CategoryId =
  | 'japanese' | 'javascript' | 'hackathon' | 'tech'
  | 'japanCourse' | 'academic' | 'proposal' | 'personal'

/** 0 = Monday ... 6 = Sunday (not JS's Sunday-first getDay()). */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type View = 'dashboard' | 'week' | 'progress' | 'hackathon'
