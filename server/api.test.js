// Run with: npm run test:server   (starts a temporary database by itself, or set TEST_MONGODB_URI)
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { setMailSink } from './mailer.js'
import { SyncDoc, User } from './models.js'

let server, strictServer, base, strictBase, mem
const PW = 'correct horse battery'

before(async () => {
  let uri = process.env.TEST_MONGODB_URI
  if (!uri) { const { MongoMemoryServer } = await import('mongodb-memory-server'); mem = await MongoMemoryServer.create(); uri = mem.getUri() }
  await mongoose.connect(uri, { dbName: `ft_test_${Date.now()}` })
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()))
  const listen = (app) => new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
  server = await listen(createApp({ relaxed: true }))   // generous limits for the normal tests
  strictServer = await listen(createApp())              // real limits for the rate-limit test
  base = `http://127.0.0.1:${server.address().port}`
  strictBase = `http://127.0.0.1:${strictServer.address().port}`
})
after(async () => {
  server.close(); strictServer.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  await mem?.stop()
})

/** A tiny browser: keeps cookies between calls and sends the headers our client sends. */
class Browser {
  constructor(root = () => base) { this.cookie = ''; this.root = root }
  async call(method, path, body, headers = { 'X-Requested-With': 'focus-tracker' }) {
    const res = await fetch(this.root() + path, { method, headers: { 'Content-Type': 'application/json', ...headers, ...(this.cookie ? { cookie: this.cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
    const set = res.headers.getSetCookie?.() ?? []
    for (const c of set) { const pair = c.split(';')[0]; this.cookie = pair.endsWith('=') ? '' : pair }
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers, setCookie: set }
  }
}
let n = 0
const email = () => `user${++n}_${Date.now()}@example.com`
const snapshot = (title) => ({ tasks: [{ id: 't1', title }], categories: [{ id: 'other' }], events: [], sessions: [], rules: [], commitments: [], projects: [], settings: {} })

test('sign up logs you in, with a secure cookie and no password in the answer', async () => {
  const b = new Browser(); const e = email()
  const r = await b.call('POST', '/api/auth/signup', { email: e, password: PW, name: ' Ritu ' })
  assert.equal(r.status, 201)
  assert.equal(r.body.user.email, e); assert.equal(r.body.user.name, 'Ritu')
  assert.ok(!JSON.stringify(r.body).toLowerCase().includes('password'))
  const cookie = r.setCookie[0]
  assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Lax/i)
  assert.equal((await b.call('GET', '/api/auth/me')).body.user.email, e)
})

test('passwords are stored hashed, never as text', async () => {
  const b = new Browser(); const e = email()
  await b.call('POST', '/api/auth/signup', { email: e, password: PW })
  const u = await User.findOne({ email: e })
  assert.ok(u.passwordHash.startsWith('scrypt$')); assert.ok(!u.passwordHash.includes(PW))
})

test('duplicate email, weak password and bad email are refused', async () => {
  const b = new Browser(); const e = email()
  await b.call('POST', '/api/auth/signup', { email: e, password: PW })
  assert.equal((await b.call('POST', '/api/auth/signup', { email: e.toUpperCase(), password: PW })).status, 409)
  assert.equal((await b.call('POST', '/api/auth/signup', { email: email(), password: 'short' })).status, 400)
  assert.equal((await b.call('POST', '/api/auth/signup', { email: 'not-an-email', password: PW })).status, 400)
})

test('login: right password works, wrong password and unknown email give the same answer', async () => {
  const e = email(); await new Browser().call('POST', '/api/auth/signup', { email: e, password: PW })
  const ok = new Browser(); assert.equal((await ok.call('POST', '/api/auth/login', { email: e, password: PW })).status, 200)
  const wrong = await new Browser().call('POST', '/api/auth/login', { email: e, password: 'wrong password!!' })
  const unknown = await new Browser().call('POST', '/api/auth/login', { email: email(), password: PW })
  assert.equal(wrong.status, 401); assert.equal(unknown.status, 401)
  assert.equal(wrong.body.error, unknown.body.error)
})

test('database operator injection is rejected', async () => {
  const e = email(); await new Browser().call('POST', '/api/auth/signup', { email: e, password: PW })
  const b = new Browser()
  assert.equal((await b.call('POST', '/api/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 401)
  assert.equal((await b.call('POST', '/api/auth/forgot', { email: { $ne: null } })).status, 200) // generic answer, nothing leaked
  assert.equal((await b.call('POST', '/api/auth/reset', { token: { $ne: '' }, password: PW })).status, 400)
})

test('logout ends the session on the server', async () => {
  const b = new Browser(); await b.call('POST', '/api/auth/signup', { email: email(), password: PW })
  const stolen = b.cookie
  await b.call('POST', '/api/auth/logout')
  const thief = new Browser(); thief.cookie = stolen
  assert.equal((await thief.call('GET', '/api/auth/me')).status, 401)
})

test('changing requests without the custom header, or from another site, are blocked', async () => {
  const b = new Browser()
  assert.equal((await b.call('POST', '/api/auth/login', { email: email(), password: PW }, {})).status, 403)
  assert.equal((await b.call('POST', '/api/auth/login', { email: email(), password: PW }, { 'X-Requested-With': 'focus-tracker', Origin: 'https://evil.example' })).status, 403)
})

test('security headers are set and the framework is not advertised', async () => {
  const r = await new Browser().call('GET', '/api/auth/me')
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('x-frame-options'), 'DENY')
  assert.equal(r.headers.get('x-powered-by'), null)
})

test('password reset: generic answer, single-use link, signs out everywhere', async () => {
  const e = email(); const mails = []; setMailSink((m) => mails.push(m))
  const device = new Browser(); await device.call('POST', '/api/auth/signup', { email: e, password: PW })
  const unknown = await new Browser().call('POST', '/api/auth/forgot', { email: email() })
  const known = await new Browser().call('POST', '/api/auth/forgot', { email: e })
  assert.deepEqual(unknown.body, known.body); assert.equal(mails.length, 1)
  const token = mails[0].text.match(/token=([\w-]+)/)[1]
  assert.equal((await new Browser().call('POST', '/api/auth/reset', { token: 'nope', password: 'a brand new password' })).status, 400)
  assert.equal((await new Browser().call('POST', '/api/auth/reset', { token, password: 'a brand new password' })).status, 200)
  assert.equal((await new Browser().call('POST', '/api/auth/reset', { token, password: 'another new password' })).status, 400) // link works once
  assert.equal((await device.call('GET', '/api/auth/me')).status, 401)                                                  // old session ended
  assert.equal((await new Browser().call('POST', '/api/auth/login', { email: e, password: PW })).status, 401)
  assert.equal((await new Browser().call('POST', '/api/auth/login', { email: e, password: 'a brand new password' })).status, 200)
  setMailSink(null)
})

test('reset links stop working after 30 minutes', async () => {
  const e = email(); const mails = []; setMailSink((m) => mails.push(m))
  await new Browser().call('POST', '/api/auth/signup', { email: e, password: PW })
  await new Browser().call('POST', '/api/auth/forgot', { email: e })
  await User.updateOne({ email: e }, { resetExpires: new Date(Date.now() - 1000) })
  assert.equal((await new Browser().call('POST', '/api/auth/reset', { token: mails[0].text.match(/token=([\w-]+)/)[1], password: 'a brand new password' })).status, 400)
  setMailSink(null)
})

test('change password needs the current one and signs out other devices', async () => {
  const e = email(); const a = new Browser(); const b = new Browser()
  await a.call('POST', '/api/auth/signup', { email: e, password: PW }); await b.call('POST', '/api/auth/login', { email: e, password: PW })
  assert.equal((await a.call('POST', '/api/auth/password', { current: 'wrong', next: 'a brand new password' })).status, 403)
  assert.equal((await a.call('POST', '/api/auth/password', { current: PW, next: 'a brand new password' })).status, 200)
  assert.equal((await a.call('GET', '/api/auth/me')).status, 200); assert.equal((await b.call('GET', '/api/auth/me')).status, 401)
})

test('sync needs sign-in', async () => {
  const b = new Browser()
  assert.equal((await b.call('GET', '/api/sync')).status, 401)
  assert.equal((await b.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('x') })).status, 401)
})

test('sync: save, read back, nothing for a new account', async () => {
  const b = new Browser(); await b.call('POST', '/api/auth/signup', { email: email(), password: PW })
  assert.deepEqual((await b.call('GET', '/api/sync')).body, { rev: 0, data: null })
  const put = await b.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('first') })
  assert.equal(put.body.rev, 1)
  const get = await b.call('GET', '/api/sync')
  assert.equal(get.body.rev, 1); assert.equal(get.body.data.tasks[0].title, 'first')
  assert.equal((await b.call('GET', '/api/sync?since=1')).body.unchanged, true)
})

test('USER DATA ISOLATION: one account can never read or overwrite another', async () => {
  const alice = new Browser(); const bob = new Browser()
  await alice.call('POST', '/api/auth/signup', { email: email(), password: PW }); await bob.call('POST', '/api/auth/signup', { email: email(), password: PW })
  await alice.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('alice secret') })
  assert.deepEqual((await bob.call('GET', '/api/sync')).body, { rev: 0, data: null })      // Bob sees nothing of Alice's
  await bob.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('bob data') })
  assert.equal((await alice.call('GET', '/api/sync')).body.data.tasks[0].title, 'alice secret') // and Bob did not overwrite it
  assert.equal(await SyncDoc.countDocuments({}) >= 2, true)
})

test('sync conflict: a stale device is refused, and can choose to overwrite', async () => {
  const e = email(); const phone = new Browser(); const laptop = new Browser()
  await phone.call('POST', '/api/auth/signup', { email: e, password: PW }); await laptop.call('POST', '/api/auth/login', { email: e, password: PW })
  await phone.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('v1') })
  await laptop.call('PUT', '/api/sync', { baseRev: 1, data: snapshot('laptop edit') })                // rev 2
  const stale = await phone.call('PUT', '/api/sync', { baseRev: 1, data: snapshot('phone edit') })
  assert.equal(stale.status, 409); assert.equal(stale.body.rev, 2)
  assert.equal((await phone.call('GET', '/api/sync')).body.data.tasks[0].title, 'laptop edit')        // nothing was lost
  assert.equal((await phone.call('PUT', '/api/sync', { baseRev: 1, data: snapshot('phone edit'), force: true })).body.rev, 3)
})

test('sync rejects malformed or oversized data', async () => {
  const b = new Browser(); await b.call('POST', '/api/auth/signup', { email: email(), password: PW })
  assert.equal((await b.call('PUT', '/api/sync', { baseRev: 0, data: 'nope' })).status, 400)
  assert.equal((await b.call('PUT', '/api/sync', { baseRev: 0, data: { ...snapshot('x'), tasks: [{ title: 'no id' }] } })).status, 400)
  assert.equal((await b.call('PUT', '/api/sync', { baseRev: 'zero', data: snapshot('x') })).status, 400)
  assert.equal((await b.call('PUT', '/api/sync', { baseRev: 0, data: { ...snapshot('x'), tasks: [{ id: 'a', blob: 'z'.repeat(9_000_000) }] } })).status, 413)
})

test('the AI agent needs sign-in', async () => {
  assert.equal((await new Browser().call('POST', '/api/agent', { text: 'gym', today: '2026-12-23', categories: [] })).status, 401)
})

test('deleting an account removes the account and its data', async () => {
  const e = email(); const b = new Browser(); await b.call('POST', '/api/auth/signup', { email: e, password: PW })
  await b.call('PUT', '/api/sync', { baseRev: 0, data: snapshot('mine') })
  const id = (await b.call('GET', '/api/auth/me')).body.user.id
  assert.equal((await b.call('DELETE', '/api/auth/account', { password: 'wrong' })).status, 403)
  assert.equal((await b.call('DELETE', '/api/auth/account', { password: PW })).status, 200)
  assert.equal(await User.countDocuments({ email: e }), 0); assert.equal(await SyncDoc.countDocuments({ userId: id }), 0)
  assert.equal((await new Browser().call('POST', '/api/auth/login', { email: e, password: PW })).status, 401)
})

test('brute force: repeated wrong passwords get locked out (real limits)', async () => {
  const e = email(); const b = new Browser(() => strictBase)
  await b.call('POST', '/api/auth/signup', { email: e, password: PW })
  const codes = []
  for (let i = 0; i < 7; i++) codes.push((await b.call('POST', '/api/auth/login', { email: e, password: 'wrong password!!' })).status)
  assert.deepEqual(codes.slice(0, 5), [401, 401, 401, 401, 401]); assert.equal(codes[5], 429)
  assert.equal((await b.call('POST', '/api/auth/login', { email: e, password: PW })).status, 429) // even the right password is paused
})
