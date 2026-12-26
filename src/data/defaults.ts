import type { Category, Settings } from '../types'

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'study', name: 'Study', color: '#6366F1' },
  { id: 'work', name: 'Work', color: '#0EA5E9' },
  { id: 'programming', name: 'Programming', color: '#F59E0B' },
  { id: 'personal', name: 'Personal', color: '#EC4899' },
  { id: 'projects', name: 'Projects', color: '#8B5CF6' },
  { id: 'health', name: 'Health and Fitness', color: '#10B981' },
  { id: 'other', name: 'Other', color: '#94A3B8' },
]

export const DEFAULT_SETTINGS: Settings = {
  name: '', theme: 'system', defaultFocusMin: 25,
  workHours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ enabled: d < 5, start: '09:00', end: '17:00' })),
  showProjects: true,
  pomodoro: false, shortBreakMin: 5, longBreakMin: 15, longBreakEvery: 4, soundOn: true,
}
