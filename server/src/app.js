import path from 'node:path'
import compression from 'compression'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import pinoHttp from 'pino-http'
import { contentSecurityPolicy } from './csp.js'
import { databaseIsUp } from './db.js'
import { ApiError } from './errors.js'
import { accountRoutes } from './routes/account.js'
import { adminRoutes } from './routes/admin.js'
import { demoRoutes } from './routes/demo.js'
import { publicRoutes } from './routes/public.js'
import { webhookRoutes } from './routes/webhooks.js'

export function createApp({ config, auth, payments, bookings, refunds, logger }) {
  const app = express()
  app.set('trust proxy', config.TRUST_PROXY)
  app.disable('x-powered-by')

  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      serializers: {
        // Leaves out headers, which carry sign-in tokens.
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  )
  app.use(helmet({ contentSecurityPolicy: contentSecurityPolicy(config), crossOriginEmbedderPolicy: false }))
  // Text such as scripts and JSON shrinks to about a third. Pictures are already compressed, so they are skipped.
  app.use(compression())

  app.get('/api/health', async (req, res) => {
    const up = await databaseIsUp()
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'database_unavailable' })
  })

  const context = { bookings, refunds, payments, logger }
  app.use('/api', webhookRoutes(context))

  app.use('/api', cors({ origin: new URL(config.CLIENT_URL).origin }))
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: () => {
        throw new ApiError(429, 'too_many_requests', 'Please wait a minute and try again.')
      },
    }),
  )
  app.use('/api', express.json({ limit: '100kb' }))
  app.use('/api', ...auth.middleware)
  app.use('/api', publicRoutes(context))
  app.use('/api', accountRoutes(context))
  app.use('/api/admin', adminRoutes(context))
  if (config.DEMO_MODE) app.use('/api', demoRoutes(context))
  app.use('/api', () => {
    throw new ApiError(404, 'not_found', 'There is nothing at this address.')
  })

  if (config.CLIENT_DIST) serveClient(app, path.resolve(config.CLIENT_DIST))

  // eslint-disable-next-line no-unused-vars -- Express recognises an error handler by its four parameters
  app.use((error, req, res, next) => {
    const known = toApiError(error)
    if (known.status >= 500) req.log.error({ err: error }, 'Request failed')
    res.status(known.status).json({ error: { code: known.code, message: known.message, details: known.details } })
  })
  return app
}

function toApiError(error) {
  if (error instanceof ApiError) return error
  // Errors from Express itself, such as malformed JSON or a body that is too large.
  if (error.status >= 400 && error.status < 500) return new ApiError(error.status, 'invalid_request', 'The request could not be read.')
  return new ApiError(500, 'server_error', 'Something went wrong. Please try again.')
}

function serveClient(app, folder) {
  // Files under /assets have a fingerprint in their name, so they never change.
  app.use('/assets', express.static(path.join(folder, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
  app.use(express.static(folder, { index: false }))
  // Every other address is a page of the client app.
  app.get('/{*page}', (req, res) => {
    res.set('Cache-Control', 'no-cache')
    res.sendFile(path.join(folder, 'index.html'))
  })
}
