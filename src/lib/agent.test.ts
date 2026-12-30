import { describe, expect, it } from 'vitest'
import { parseLocal, type AgentCtx } from './agent'
import type { Category } from '../types'

const cat = (id: string, name: string): Category => ({ id, name, color: '#000' })
const ctx: AgentCtx = { today: '2026-12-23', defaultMin: 25, defaultWhen: 'today', // a Wednesday
  categories: [cat('study', 'Study'), cat('work', 'Work'), cat('programming', 'Programming'), cat('personal', 'Personal'), cat('health', 'Health and Fitness'), cat('other', 'Other')] }
const one = (text: string, c = ctx) => parseLocal(text, c)[0]

describe('local task agent', () => {
  it('reads minutes, hours and mixed durations', () => {
    expect(one('Read 45 min').estimateMin).toBe(45)
    expect(one('Study 2 hours').estimateMin).toBe(120)
    expect(one('Coding 1h 15m').estimateMin).toBe(75)
    expect(one('Coding 1h30').estimateMin).toBe(90)
    expect(one('Walk half an hour').estimateMin).toBe(30)
    expect(one('Walk').estimateMin).toBe(25) // default
  })
  it('daily and weekday repeats', () => {
    expect(one('Japanese 60 min every day')).toMatchObject({ repeat: true, weekdays: [0, 1, 2, 3, 4, 5, 6] })
    expect(one('Gym weekdays')).toMatchObject({ repeat: true, weekdays: [0, 1, 2, 3, 4] })
    expect(one('Clean the house on weekends')).toMatchObject({ repeat: true, weekdays: [5, 6] })
  })
  it('named days repeat, a single day name is one next occurrence', () => {
    expect(one('JavaScript Mon Wed Fri')).toMatchObject({ repeat: true, weekdays: [0, 2, 4] })
    expect(one('Call mum on Friday')).toMatchObject({ repeat: false, date: '2026-12-25' })
  })
  it('dates, tomorrow and a past month means next year', () => {
    expect(one('Dentist tomorrow').date).toBe('2026-12-24')
    expect(one('Submit report 15 feb').date).toBe('2027-02-15')
    expect(one('Party 2026-12-31').date).toBe('2026-12-31')
  })
  it('priority words', () => {
    expect(one('Fix bug urgent').priority).toBe('high')
    expect(one('Tidy desk whenever').priority).toBe('low')
    expect(one('Write notes').priority).toBe('medium')
  })
  it('cleans the title', () => {
    expect(one('Japanese 60 min every day').title).toBe('Japanese')
    expect(one('- Gym 45 min weekdays').title).toBe('Gym')
    expect(one('Dentist tomorrow 30 min important').title).toBe('Dentist')
  })
  it('guesses categories, including your own', () => {
    expect(one('Gym').categoryId).toBe('health')
    expect(one('Buy groceries').categoryId).toBe('personal')
    expect(one('Quarterly report').categoryId).toBe('work')
    expect(one('Origami', { ...ctx, categories: [...ctx.categories, cat('crafts', 'Crafts and Origami')] }).categoryId).toBe('crafts')
  })
  it('one task per line, ignoring blanks', () => expect(parseLocal('Read\n\n  \nWrite', ctx).map((d) => d.title)).toEqual(['Read', 'Write']))
  it('a heading applies to the lines under it', () => {
    const d = parseLocal('Every weekday:\n- Read 30 min\n- Email 15 min\nWeekends:\n- Clean 1.5 hours', ctx)
    expect(d.map((x) => x.weekdays)).toEqual([[0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [5, 6]]); expect(d[2].estimateMin).toBe(90)
  })
  it('a timetable written by day repeats weekly', () => {
    const d = parseLocal('Monday: Japanese 60 min\nTuesday: Hackathon 75 min', ctx)
    expect(d.every((x) => x.repeat)).toBe(true); expect(d.map((x) => x.weekdays)).toEqual([[0], [1]])
  })
  it('a schedule at the end of a comma list applies to the whole list', () => {
    const d = parseLocal('japanese 1h, javascript 75min, gym 45 min every day', ctx)
    expect(d).toHaveLength(3); expect(d.every((x) => x.repeat && x.weekdays.length === 7)).toBe(true)
  })
  it('uses the "if I don\'t say when" default', () => {
    expect(one('Tidy', { ...ctx, defaultWhen: 'daily' }).repeat).toBe(true)
    expect(one('Tidy', { ...ctx, defaultWhen: 'tomorrow' }).date).toBe('2026-12-24')
  })
  it('never makes more than 30 tasks, and ignores empty input', () => {
    expect(parseLocal(Array.from({ length: 50 }, (_, i) => `Task ${i}`).join('\n'), ctx)).toHaveLength(30)
    expect(parseLocal('   \n\n', ctx)).toEqual([])
  })
})
