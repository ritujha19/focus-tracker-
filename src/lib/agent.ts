import type { Category, Priority } from '../types'
import { addDaysISO, dayIndexOf, parseISO, toISO } from './date'

export type DefaultWhen = 'today' | 'tomorrow' | 'daily' | 'weekdays'
export interface Draft {
  id: string; include: boolean; title: string; estimateMin: number; categoryId: string; priority: Priority
  repeat: boolean; weekdays: number[]; date: string // weekdays: 0 = Monday ... 6 = Sunday
}
export interface AgentCtx { today: string; categories: Category[]; defaultMin: number; defaultWhen: DefaultWhen }
type Sched = { repeat: boolean; weekdays: number[]; date?: string }

const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const ALL = [0, 1, 2, 3, 4, 5, 6]
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const DAY_RE = /\b(mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|rs|urday|s)?s?\b/gi
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
const dayIdx = (w: string) => DAYS.indexOf(w.slice(0, 3).toLowerCase())

const KEYWORDS: Record<string, string[]> = {
  study: ['study', 'learn', 'revise', 'revision', 'homework', 'exam', 'lecture', 'course', 'japanese', 'language', 'vocab', 'read '],
  programming: ['code', 'coding', 'javascript', 'python', 'react', 'program', 'debug', 'github', 'css', 'html'],
  work: ['work', 'meeting', 'email', 'report', 'client', 'office', 'invoice'],
  health: ['gym', 'workout', 'run', 'exercise', 'yoga', 'walk', 'fitness', 'stretch', 'swim'],
  personal: ['shopping', 'grocer', 'buy ', 'clean', 'laundry', 'call', 'family', 'dentist', 'doctor', 'bills', 'cook', 'friend'],
  projects: ['project', 'portfolio', 'hackathon', 'proposal'],
}

function parseMinutes(s: string): number | undefined {
  if (/half\s+(?:an?\s+)?hour/i.test(s)) return 30
  let total = 0
  const compact = s.match(/(\d+)\s*h\s*(\d+)\b/i) // 1h30
  if (compact) total = +compact[1] * 60 + +compact[2]
  else {
    const h = s.match(/(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b/i)
    const m = s.match(/(\d+)\s*(?:m|mins?|minutes?)\b/i)
    if (h) total += parseFloat(h[1]) * 60
    if (m) total += +m[1]
    if (!h && !m && /\b(?:an?|one)\s+hour\b/i.test(s)) total = 60
  }
  total = Math.round(total)
  return total > 0 && total <= 600 ? total : undefined
}

function parseDate(s: string, today: string): string | undefined {
  const year = parseISO(today).getFullYear()
  const iso = s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  let d: Date | undefined
  if (iso) d = new Date(+iso[1], +iso[2] - 1, +iso[3])
  else {
    const a = s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}\\b`, 'i'))
    const b = s.match(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'))
    if (a) d = new Date(year, MONTHS.indexOf(a[2].toLowerCase()), +a[1])
    else if (b) d = new Date(year, MONTHS.indexOf(b[1].toLowerCase()), +b[2])
    if (d && toISO(d) < today) d.setFullYear(year + 1) // "15 Feb" said in December means next year
  }
  return d && !isNaN(d.getTime()) ? toISO(d) : undefined
}

function scheduleOf(s: string, today: string, timetable: boolean): Sched | null {
  if (/\b(every\s?day|daily|each day|everyday)\b/i.test(s)) return { repeat: true, weekdays: ALL }
  if (/\bweek\s?days?\b|\bmon(?:day)?\s*(?:-|to|through)\s*fri(?:day)?\b/i.test(s)) return { repeat: true, weekdays: [0, 1, 2, 3, 4] }
  if (/\bweekends?\b/i.test(s)) return { repeat: true, weekdays: [5, 6] }
  const days = [...new Set([...s.matchAll(DAY_RE)].map((m) => dayIdx(m[1])))].sort()
  if (days.length) {
    if (timetable || days.length > 1 || /\b(every|each|weekly)\b/i.test(s)) return { repeat: true, weekdays: days }
    let ahead = (days[0] - dayIndexOf(parseISO(today)) + 7) % 7
    if (ahead === 0 && /\bnext\b/i.test(s)) ahead = 7
    return { repeat: false, weekdays: [], date: addDaysISO(today, ahead) }
  }
  const d = parseDate(s, today)
  if (d) return { repeat: false, weekdays: [], date: d }
  if (/\btomorrow\b/i.test(s)) return { repeat: false, weekdays: [], date: addDaysISO(today, 1) }
  if (/\b(today|tonight)\b/i.test(s)) return { repeat: false, weekdays: [], date: today }
  return null
}

function guessCategory(text: string, cats: Category[]): string {
  const t = text.toLowerCase()
  for (const c of cats) { // your own category names first
    const words = c.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3)
    if (words.some((w) => new RegExp(`\\b${w}`).test(t))) return c.id
  }
  for (const [id, words] of Object.entries(KEYWORDS)) if (cats.some((c) => c.id === id) && words.some((w) => t.includes(w))) return id
  return cats.some((c) => c.id === 'other') ? 'other' : cats[0].id
}

function cleanTitle(s: string): string {
  let t = s.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, '')
  const strip = [
    /\b(?:for\s+)?\d+\s*h\s*\d+\s*(?:m|mins?|minutes?)?\b/gi,
    /\b(?:for\s+)?\d+(?:\.\d+)?\s*(?:h|hrs?|hours?)\b(?:\s*\d+\s*(?:m|mins?|minutes?)\b)?/gi,
    /\b(?:for\s+)?\d+\s*(?:m|mins?|minutes?)\b/gi,
    /\b(?:for\s+)?(?:half\s+(?:an?\s+)?hour|(?:an?|one)\s+hour)\b/gi,
    /\b(?:every\s?day|each day|everyday|daily|weekdays?|week days?|weekends?|weekly)\b/gi,
    /\bmon(?:day)?\s*(?:-|to|through)\s*fri(?:day)?\b/gi,
    /\b(?:every|each|on|next)?\s*(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|rs|urday|s)?s?\b/gi,
    /\b\d{4}-\d{2}-\d{2}\b/g,
    new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\b`, 'gi'),
    new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, 'gi'),
    /\b(?:today|tomorrow|tonight)\b/gi,
    /\b(?:urgent|asap|important|high[\s-]?priority|top priority|low[\s-]?priority|optional|whenever|if time)\b|!{2,}/gi,
    /^\s*(?:please\s+|i\s+(?:want|need|have)\s+to\s+|add\s+|remind me to\s+|todo:?\s*)/i,
  ]
  for (const r of strip) t = t.replace(r, ' ')
  t = t.replace(/[,:;()[\]]/g, ' ').replace(/\s+/g, ' ').trim()
  let prev = ''
  while (prev !== t) { // drop dangling words and dashes at the ends
    prev = t
    t = t.replace(/^(?:at|on|for|and|to|every|each|[-–])\s+/i, '').replace(/\s+(?:at|on|for|and|to|every|each|[-–])$/i, '').trim()
  }
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}

/** The local agent: reads one task per line (or comma-separated), plus "Every weekday:" style headings. */
export function parseLocal(text: string, ctx: AgentCtx): Draft[] {
  const timetable = new Set([...text.matchAll(DAY_RE)].map((m) => dayIdx(m[1]))).size >= 2 // "Monday: ..., Tuesday: ..." means weekly
  const fallback: Sched = ctx.defaultWhen === 'daily' ? { repeat: true, weekdays: ALL } : ctx.defaultWhen === 'weekdays' ? { repeat: true, weekdays: [0, 1, 2, 3, 4] }
    : { repeat: false, weekdays: [], date: ctx.defaultWhen === 'tomorrow' ? addDaysISO(ctx.today, 1) : ctx.today }
  const duration = /\d+(?:\.\d+)?\s*(?:h|hrs?|hours?|m|mins?|minutes?)\b/gi
  let heading: Sched | null = null
  const out: Draft[] = []

  for (const line of text.split(/\r?\n|;|•/).map((l) => l.trim()).filter(Boolean)) {
    if (/^[^:]{1,40}:$/.test(line)) { heading = scheduleOf(line, ctx.today, true); continue }
    const parts = (line.match(duration) ?? []).length >= 2 && line.includes(',') ? line.split(',') : [line]
    const own = parts.map((p) => scheduleOf(p, ctx.today, timetable))
    // "A 1h, B 75min, C 45 min every day": a schedule at the end of a list applies to the whole list
    const shared = parts.length > 1 && own.slice(0, -1).every((x) => x === null) ? own[own.length - 1] : null
    for (const [i, part] of parts.entries()) {
      const title = cleanTitle(part)
      if (title.length < 2) continue
      const sched = own[i] ?? shared ?? heading ?? fallback
      out.push({
        id: uid(), include: true, title, estimateMin: parseMinutes(part) ?? ctx.defaultMin, categoryId: guessCategory(part, ctx.categories),
        priority: /\b(urgent|asap|important|high[\s-]?priority|top priority)\b|!{2,}/i.test(part) ? 'high' : /\b(low[\s-]?priority|optional|whenever|if time)\b/i.test(part) ? 'low' : 'medium',
        repeat: sched.repeat, weekdays: sched.repeat ? sched.weekdays : [], date: sched.date ?? ctx.today,
      })
    }
  }
  return out.slice(0, 30)
}

/** Never trust a response blindly: coerce every field into something valid. */
function normalize(raw: unknown, ctx: AgentCtx): Draft[] {
  if (!Array.isArray(raw)) return []
  const ids = new Set(ctx.categories.map((c) => c.id))
  return raw.slice(0, 30).flatMap((t: any) => {
    const title = typeof t?.title === 'string' ? t.title.trim().slice(0, 120) : ''
    if (!title) return []
    const repeat = t.repeat === true
    const weekdays = Array.isArray(t.weekdays) ? [...new Set<number>(t.weekdays.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 6))].sort() : []
    return [{
      id: uid(), include: true, title,
      estimateMin: Number.isFinite(t.estimateMin) && t.estimateMin > 0 && t.estimateMin <= 600 ? Math.round(t.estimateMin) : ctx.defaultMin,
      categoryId: ids.has(t.categoryId) ? t.categoryId : ids.has('other') ? 'other' : ctx.categories[0].id,
      priority: (['low', 'medium', 'high'] as const).includes(t.priority) ? t.priority : 'medium',
      repeat, weekdays: repeat ? (weekdays.length ? weekdays : ALL) : [],
      date: typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : ctx.today,
    } as Draft]
  })
}

/** AI agent: asks the local helper server, which holds the API key. */
export async function askAI(text: string, ctx: AgentCtx): Promise<Draft[]> {
  const r = await fetch('/api/agent', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, today: ctx.today, defaultMin: ctx.defaultMin, defaultWhen: ctx.defaultWhen, categories: ctx.categories.map((c) => ({ id: c.id, name: c.name })) }),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error ?? `request failed (${r.status})`)
  return normalize(data.tasks, ctx)
}
