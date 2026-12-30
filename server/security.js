import crypto from 'node:crypto'

// ---- passwords: scrypt (built into Node), random salt, constant-time compare ----
const scrypt = (pw, salt, N, r, p) => new Promise((resolve, reject) =>
  crypto.scrypt(pw, salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key))))

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16)
  const key = await scrypt(pw, salt, 16384, 8, 1)
  return `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}` // parameters are stored so they can be raised later
}
export async function verifyPassword(pw, stored) {
  const [alg, N, r, p, salt, hash] = String(stored).split('$')
  if (alg !== 'scrypt') return false
  const key = await scrypt(pw, Buffer.from(salt, 'base64'), +N, +r, +p)
  const expected = Buffer.from(hash, 'base64')
  return key.length === expected.length && crypto.timingSafeEqual(key, expected)
}
// Verified when the email is unknown, so "no such user" takes as long as "wrong password".
export const DUMMY_HASH = await hashPassword('timing-equaliser-not-a-real-password')

// ---- tokens: only the SHA-256 hash is stored, so a database leak can't be used to sign in ----
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
export const newToken = () => crypto.randomBytes(32).toString('base64url')

// ---- validation: values must be strings (blocks NoSQL operator injection like {"$gt": ""}) ----
export const normEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '')
export const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)
export const validPassword = (p) => typeof p === 'string' && p.length >= 10 && p.length <= 128
export const cleanName = (n) => (typeof n === 'string' ? n.trim().slice(0, 80) : '')

export function readCookie(req, name) {
  const header = req.headers.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) { try { return decodeURIComponent(part.slice(i + 1).trim()) } catch { return null } }
  }
  return null
}

/** Sliding-window rate limit kept in memory (fine for one server process). */
export function rateLimit({ name, windowMs, max, key = (req) => req.ip }) {
  const hits = new Map()
  return (req, res, next) => {
    const k = `${name}:${key(req)}`
    const now = Date.now()
    const recent = (hits.get(k) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)))
      return res.status(429).json({ error: 'Too many attempts. Please wait a while and try again.' })
    }
    recent.push(now)
    hits.set(k, recent)
    if (hits.size > 10_000) for (const [hk, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(hk)
    next()
  }
}
