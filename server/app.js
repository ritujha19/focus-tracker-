import express from 'express'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { authRouter } from './auth.js'
import { syncRouter } from './sync.js'
import { agentRouter } from './agent.js'

const isProd = () => process.env.NODE_ENV === 'production'

function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (isProd()) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains')
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
  }
  next()
}

/** Cross-site request protection: changing requests need a custom header (which other sites can't add without our permission) and a same-site Origin. */
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  if (req.get('x-requested-with') !== 'focus-tracker') return res.status(403).json({ error: 'Blocked request.' })
  const origin = req.get('origin')
  if (origin) {
    let host = ''
    try { host = new URL(origin).host } catch { /* invalid origin */ }
    if (host !== req.get('host')) return res.status(403).json({ error: 'Blocked request.' })
  }
  next()
}

export function createApp({ relaxed = false } = {}) {
  const app = express()
  app.disable('x-powered-by')
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1) // only when a hosting proxy sits in front, or clients could fake their address
  app.use(securityHeaders)
  app.use('/api', csrfGuard)
  app.use('/api/sync', express.json({ limit: '8mb' }), syncRouter()) // before the small default limit
  app.use('/api', express.json({ limit: '20kb' }))
  app.use('/api/auth', authRouter({ relaxed }))
  app.use('/api/agent', agentRouter({ relaxed }))
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist')
  if (isProd() && existsSync(dist)) { // one service serves both the website and the API
    app.use(express.static(dist))
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
  }

  app.use((err, _req, res, _next) => { // never leak internals
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'That is too large.' })
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
    console.error('Server error:', err?.message)
    res.status(500).json({ error: 'Something went wrong.' })
  })
  return app
}
