import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import pino from 'pino'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, inject } from 'vitest'
import { createApp } from '../src/app.js'
import { loadConfig } from '../src/config.js'
import { connectDatabase, disconnectDatabase } from '../src/db.js'
import { demoAuth } from '../src/middleware/auth.js'
import { Movie, Show } from '../src/models/index.js'
import { demoPayments } from '../src/payments/demo.js'
import { createServices } from '../src/services/index.js'

export const HOUR = 60 * 60_000

export function useApp() {
  const t = {}

  beforeAll(async () => {
    const uri = new URL(inject('mongoUri'))
    uri.pathname = `/${randomUUID()}`
    await connectDatabase(uri.href)
  })
  afterAll(disconnectDatabase)

  beforeEach(async () => {
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})))
    t.offset = 0
    t.mail = []
    t.payments = demoPayments()
    const logger = pino({ level: 'silent' })
    const config = loadConfig({ NODE_ENV: 'test', DEMO_MODE: 'true', MONGODB_URI: 'unused' })
    const auth = demoAuth()
    t.services = createServices({
      payments: t.payments,
      sendMail: async (message) => t.mail.push(message),
      getEmail: auth.getEmail,
      clientUrl: config.CLIENT_URL,
      logger,
      now: () => new Date(Date.now() + t.offset),
    })
    t.app = createApp({ config, auth, payments: t.payments, ...t.services, logger })
    t.movie = await Movie.create({ title: 'Until Dawn', genres: ['Horror'], runtime: 103 })
    t.show = await Show.create({
      movie: t.movie._id, screen: 'Screen 1', startsAt: new Date(Date.now() + 48 * HOUR), price: 25_000,
    })
  })

  t.as = (name) => {
    const send = (method) => (path) => {
      const call = request(t.app)[method](`/api${path}`)
      return name ? call.set('Authorization', `Bearer demo:${name}`) : call
    }
    return { get: send('get'), post: send('post'), put: send('put'), patch: send('patch'), delete: send('delete') }
  }
  t.book = (name, seats, showId = t.show.id) => t.as(name).post('/bookings').send({ showId, seats })
  t.payFor = ({ checkout }, amount = checkout.amount) =>
    t.payments.pay({ orderId: checkout.orderId, amount, currency: checkout.currency })
  t.webhook = ({ body, signature, eventId }) =>
    request(t.app)
      .post('/api/webhooks/payments')
      .set({ 'content-type': 'application/json', 'x-razorpay-signature': signature, 'x-razorpay-event-id': eventId })
      .send(body)
  t.takenSeats = async (name) => (await t.as(name).get(`/shows/${t.show.id}/seats`)).body.takenSeats
  return t
}
