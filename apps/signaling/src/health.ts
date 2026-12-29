import express from 'express'
import { VERSION } from '@peerflow/protocol'
import type { Config } from './config.js'
export function health(cfg: Config) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      'Referrer-Policy': 'no-referrer',
    })
    const origin = req.get('origin')
    if (origin && !cfg.origins.includes(origin)) return res.sendStatus(403)
    if (origin) res.set('Access-Control-Allow-Origin', origin).vary('Origin')
    next()
  })
  app.get('/healthz', (_, res) => res.json({ ok: true, version: VERSION }))
  app.get('/api/config', (_, res) => res.json({ stun: cfg.stun, relay: false, version: VERSION }))
  return app
}
