import type { Category, Snapshot } from '../types'

/** Fills in anything missing so data from an older version or another device is always safe to load. */
export function normalizeSnapshot(s: Partial<Snapshot>, defaultCategories: Category[]): Snapshot {
  return {
    tasks: (s.tasks ?? []).map((t) => ({ ...t, subtasks: t.subtasks ?? [] })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    categories: s.categories?.length ? s.categories : defaultCategories,
    events: s.events ?? [], sessions: s.sessions ?? [], rules: s.rules ?? [], commitments: s.commitments ?? [], projects: s.projects ?? [],
    settings: s.settings ?? {},
  }
}

const unionById = <T extends { id: string }>(local: T[], remote: T[]) => {
  const have = new Set(local.map((x) => x.id))
  return [...local, ...remote.filter((x) => !have.has(x.id))] // on the same id, this device's version wins
}

/** One-time merge used when you sign in with data on this device AND in the account. */
export function mergeSnapshots(local: Snapshot, remote: Partial<Snapshot>): Partial<Snapshot> {
  return {
    tasks: unionById(local.tasks, remote.tasks ?? []), categories: unionById(local.categories, remote.categories ?? []),
    events: unionById(local.events, remote.events ?? []), sessions: unionById(local.sessions, remote.sessions ?? []),
    rules: unionById(local.rules, remote.rules ?? []), commitments: unionById(local.commitments, remote.commitments ?? []),
    projects: unionById(local.projects, remote.projects ?? []),
    settings: { ...local.settings, ...(remote.settings ?? {}) }, // the account's preferences win
  }
}
