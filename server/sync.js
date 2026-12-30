import { Router } from 'express'
import { SyncDoc } from './models.js'
import { requireAuth } from './auth.js'

const KEYS = ['tasks', 'categories', 'events', 'sessions', 'rules', 'commitments', 'projects']
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next)

/** Accepts only the expected shape; anything else is rejected, never stored. */
export function sanitize(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const out = {}
  for (const k of KEYS) {
    const v = data[k] ?? []
    if (!Array.isArray(v) || v.length > 50_000 || !v.every((x) => x && typeof x === 'object' && typeof x.id === 'string')) return null
    out[k] = v
  }
  out.settings = data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings) ? data.settings : {}
  return out
}

export function syncRouter() {
  const r = Router()
  r.use(requireAuth) // every query below is filtered by req.user._id: users can only ever reach their own document

  r.get('/', wrap(async (req, res) => {
    const doc = await SyncDoc.findOne({ userId: req.user._id })
    if (!doc) return res.json({ rev: 0, data: null })
    if (Number(req.query.since) === doc.rev) return res.json({ rev: doc.rev, unchanged: true })
    res.json({ rev: doc.rev, data: JSON.parse(doc.payload) })
  }))

  r.put('/', wrap(async (req, res) => {
    const { baseRev, data, force } = req.body ?? {}
    const clean = sanitize(data)
    if (!clean || !Number.isInteger(baseRev) || baseRev < 0) return res.status(400).json({ error: 'Invalid data.' })
    const payload = JSON.stringify(clean)
    const userId = req.user._id
    if (force === true) { // "keep this device's version"
      const doc = await SyncDoc.findOneAndUpdate({ userId }, { $set: { payload }, $inc: { rev: 1 } }, { upsert: true, new: true })
      return res.json({ rev: doc.rev })
    }
    // Only succeeds if nobody saved since the revision this device last saw.
    let doc = await SyncDoc.findOneAndUpdate({ userId, rev: baseRev }, { $set: { payload }, $inc: { rev: 1 } }, { new: true })
    if (!doc && baseRev === 0) { try { doc = await SyncDoc.create({ userId, rev: 1, payload }) } catch (e) { if (e?.code !== 11000) throw e } }
    if (!doc) { const current = await SyncDoc.findOne({ userId }); return res.status(409).json({ error: 'conflict', rev: current?.rev ?? 0 }) }
    res.json({ rev: doc.rev })
  }))
  return r
}
