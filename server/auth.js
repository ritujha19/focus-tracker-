import { Router } from 'express'
import mongoose from 'mongoose'
import { Session, SyncDoc, User } from './models.js'
import { DUMMY_HASH, cleanName, hashPassword, newToken, normEmail, rateLimit, readCookie, sha256, validEmail, validPassword, verifyPassword } from './security.js'
import { sendMail } from './mailer.js'

const COOKIE = 'ft_session'
const DAY = 86_400_000
const SESSION_DAYS = 30
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next)
const publicUser = (u) => ({ id: String(u._id), email: u.email, name: u.name })
const bad = (res, msg, status = 400) => res.status(status).json({ error: msg })

async function startSession(res, userId) {
  const token = newToken()
  await Session.create({ tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) })
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: SESSION_DAYS * DAY, path: '/' })
}

/** Puts req.user on the request, or answers 401. Every route that touches personal data uses this. */
export const requireAuth = wrap(async (req, res, next) => {
  const token = readCookie(req, COOKIE)
  const session = token && await Session.findOne({ tokenHash: sha256(token) })
  if (!session || session.expiresAt < new Date()) return bad(res, 'Please sign in.', 401)
  const user = await User.findById(session.userId)
  if (!user) return bad(res, 'Please sign in.', 401)
  req.user = user
  req.sessionId = session._id
  next()
})

export function authRouter({ relaxed = false } = {}) {
  const r = Router()
  const L = (n) => (relaxed ? 100_000 : n)
  const byEmail = (req) => normEmail(req.body?.email) || req.ip
  const limits = {
    signup: rateLimit({ name: 'signup', windowMs: 3_600_000, max: L(10) }),
    loginIp: rateLimit({ name: 'login-ip', windowMs: 900_000, max: L(20) }),
    loginEmail: rateLimit({ name: 'login-email', windowMs: 900_000, max: L(5), key: byEmail }),
    forgotIp: rateLimit({ name: 'forgot-ip', windowMs: 3_600_000, max: L(10) }),
    forgotEmail: rateLimit({ name: 'forgot-email', windowMs: 3_600_000, max: L(3), key: byEmail }),
    sensitive: rateLimit({ name: 'sensitive', windowMs: 900_000, max: L(10), key: (req) => String(req.user?._id ?? req.ip) }),
  }

  r.post('/signup', limits.signup, wrap(async (req, res) => {
    const email = normEmail(req.body?.email)
    if (!validEmail(email)) return bad(res, 'Enter a valid email address.')
    if (!validPassword(req.body?.password)) return bad(res, 'Use a password of 10 to 128 characters.')
    if (await User.findOne({ email })) return bad(res, 'An account with this email already exists. Try signing in.', 409)
    let user
    try { user = await User.create({ email, name: cleanName(req.body?.name), passwordHash: await hashPassword(req.body.password) }) }
    catch (e) { if (e?.code === 11000) return bad(res, 'An account with this email already exists. Try signing in.', 409); throw e }
    await startSession(res, user._id)
    res.status(201).json({ user: publicUser(user) })
  }))

  r.post('/login', limits.loginIp, limits.loginEmail, wrap(async (req, res) => {
    const email = normEmail(req.body?.email)
    const password = req.body?.password
    if (!validEmail(email) || typeof password !== 'string' || password.length > 128) return bad(res, 'Email or password is incorrect.', 401)
    const user = await User.findOne({ email })
    const ok = await verifyPassword(password, user ? user.passwordHash : DUMMY_HASH)
    if (!user || !ok) return bad(res, 'Email or password is incorrect.', 401) // same message either way
    await startSession(res, user._id)
    res.json({ user: publicUser(user) })
  }))

  r.post('/logout', wrap(async (req, res) => {
    const token = readCookie(req, COOKIE)
    if (token) await Session.deleteOne({ tokenHash: sha256(token) })
    res.clearCookie(COOKIE, { path: '/' })
    res.json({ ok: true })
  }))

  r.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }))

  r.patch('/profile', requireAuth, wrap(async (req, res) => {
    req.user.name = cleanName(req.body?.name)
    await req.user.save()
    res.json({ user: publicUser(req.user) })
  }))

  r.post('/password', requireAuth, limits.sensitive, wrap(async (req, res) => {
    const { current, next } = req.body ?? {}
    if (typeof current !== 'string' || !(await verifyPassword(current, req.user.passwordHash))) return bad(res, 'Your current password is not correct.', 403)
    if (!validPassword(next)) return bad(res, 'Use a new password of 10 to 128 characters.')
    req.user.passwordHash = await hashPassword(next)
    await req.user.save()
    await Session.deleteMany({ userId: req.user._id, _id: mongoose.trusted({ $ne: req.sessionId }) }) // sign out every other device
    res.json({ ok: true })
  }))

  r.post('/forgot', limits.forgotIp, limits.forgotEmail, wrap(async (req, res) => {
    const email = normEmail(req.body?.email)
    if (validEmail(email)) {
      const user = await User.findOne({ email })
      if (user) {
        const token = newToken()
        user.resetHash = sha256(token)
        user.resetExpires = new Date(Date.now() + 30 * 60_000)
        await user.save()
        const base = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')
        sendMail({ to: user.email, subject: 'Reset your Focus Tracker password', text: `Open this link within 30 minutes to choose a new password:\n\n${base}/reset?token=${token}\n\nIf you did not ask for this, you can ignore this email.` })
          .catch(() => console.error('Could not send the reset email'))
      }
    }
    // The same answer whether or not the account exists, so this can't be used to find out who has an account.
    res.json({ ok: true, message: 'If an account exists for that email, a reset link has been sent.' })
  }))

  r.post('/reset', limits.forgotIp, wrap(async (req, res) => {
    const { token, password } = req.body ?? {}
    if (typeof token !== 'string' || token.length > 200) return bad(res, 'This reset link is invalid or has expired.')
    if (!validPassword(password)) return bad(res, 'Use a password of 10 to 128 characters.')
    const user = await User.findOne({ resetHash: sha256(token), resetExpires: mongoose.trusted({ $gt: new Date() }) })
    if (!user) return bad(res, 'This reset link is invalid or has expired.')
    user.passwordHash = await hashPassword(password)
    user.resetHash = undefined
    user.resetExpires = undefined // single use
    await user.save()
    await Session.deleteMany({ userId: user._id }) // sign out everywhere
    res.json({ ok: true })
  }))

  r.delete('/account', requireAuth, limits.sensitive, wrap(async (req, res) => {
    const password = req.body?.password
    if (typeof password !== 'string' || !(await verifyPassword(password, req.user.passwordHash))) return bad(res, 'Your password is not correct.', 403)
    await Promise.all([SyncDoc.deleteMany({ userId: req.user._id }), Session.deleteMany({ userId: req.user._id }), User.deleteOne({ _id: req.user._id })])
    res.clearCookie(COOKIE, { path: '/' })
    res.json({ ok: true })
  }))

  return r
}
