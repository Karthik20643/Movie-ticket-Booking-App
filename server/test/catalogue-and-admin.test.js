import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config.js'
import { AuditLog, Booking, Movie, Show } from '../src/models/index.js'
import { seed } from '../src/seed.js'
import { HOUR, useApp } from './helpers.js'

const t = useApp()
const inHours = (hours) => new Date(Date.now() + hours * HOUR).toISOString()

describe('movies and shows', () => {
  it('searches titles and genres, treating symbols as plain text', async () => {
    await Movie.create({ title: 'Lilo & Stitch', genres: ['Family'], runtime: 108 })
    const titles = async (q) => (await t.as(null).get(`/movies?q=${encodeURIComponent(q)}`)).body.movies.map((m) => m.title)
    expect(await titles('horror dawn')).toEqual(['Until Dawn'])
    expect(await titles('.*')).toEqual([])
    expect(await titles('')).toHaveLength(2)
  })

  it('lists only upcoming shows that are not cancelled', async () => {
    await Show.create({ movie: t.movie._id, screen: 'Screen 1', startsAt: new Date(Date.now() - HOUR), price: 100 })
    await Show.create({ movie: t.movie._id, screen: 'Screen 2', startsAt: inHours(5), price: 100, status: 'cancelled' })
    const { shows } = (await t.as(null).get(`/movies/${t.movie.id}/shows`)).body
    expect(shows.map((show) => show.id)).toEqual([t.show.id])
  })

  it('hides archived and unknown movies', async () => {
    await Movie.updateOne({ _id: t.movie._id }, { isActive: false })
    await t.as(null).get(`/movies/${t.movie.id}`).expect(404)
    await t.as(null).get('/movies/not-an-id').expect(404)
  })

  it('can be seeded twice without duplicates', async () => {
    const now = new Date()
    const first = await seed(now)
    expect(first.shows).toBeGreaterThan(150)
    expect(await seed(now)).toEqual(first)
  })
})

describe('favourites', () => {
  it('saves each movie once per person', async () => {
    await t.as('asha').put(`/favourites/${t.movie.id}`).expect(204)
    await t.as('asha').put(`/favourites/${t.movie.id}`).expect(204)
    expect((await t.as('asha').get('/favourites')).body.movieIds).toEqual([t.movie.id])
    expect((await t.as('ravi').get('/favourites')).body.movieIds).toEqual([])
    await t.as('asha').delete(`/favourites/${t.movie.id}`).expect(204)
    expect((await t.as('asha').get('/favourites')).body.movieIds).toEqual([])
  })
})

describe('admin', () => {
  const id = '0'.repeat(24)
  const endpoints = [
    ['get', '/stats'], ['get', '/movies'], ['post', '/movies'], ['patch', `/movies/${id}`],
    ['get', '/shows'], ['post', '/shows'], ['patch', `/shows/${id}`], ['post', `/shows/${id}/cancel`],
    ['get', '/bookings'], ['get', '/audit'],
  ]
  it.each(endpoints)('refuses %s %s to everyone else', async (method, path) => {
    await t.as('asha')[method](`/admin${path}`).expect(403)
    await t.as(null)[method](`/admin${path}`).expect(401)
  })

  it('manages movies and records who did it', async () => {
    const admin = t.as('admin')
    const { body } = await admin.post('/admin/movies').send({ title: 'New film', runtime: 90 }).expect(201)
    await admin.patch(`/admin/movies/${body.movie.id}`).send({ title: 'Renamed' }).expect(200)
    await admin.patch(`/admin/movies/${body.movie.id}`).send({ posterUrl: 'javascript:alert(1)' }).expect(400)
    await admin.patch(`/admin/movies/${body.movie.id}`).send({ _id: 'x' }).expect(400)
    expect((await Movie.findById(body.movie.id)).title).toBe('Renamed')
    const actions = (await AuditLog.find().sort({ createdAt: 1 })).map((entry) => [entry.adminId, entry.action])
    expect(actions).toEqual([['demo_admin', 'movie.create'], ['demo_admin', 'movie.update']])
  })

  it('will not hide a movie that has upcoming shows', async () => {
    await t.as('admin').patch(`/admin/movies/${t.movie.id}`).send({ isActive: false }).expect(409)
  })

  it('adds shows and skips times when the screen is busy', async () => {
    const add = (startsAt, screen = 'Screen 1') =>
      t.as('admin').post('/admin/shows').send({ movieId: t.movie.id, screen, startsAt, price: 30_000 })
    const { body } = await add([inHours(47), inHours(60), inHours(-1)]).expect(201)
    expect(body.shows).toHaveLength(1)
    expect(body.skipped).toHaveLength(2)
    await add([inHours(47)]).expect(409)
    await add([inHours(47)], 'Screen 2').expect(201)
  })

  it('will not lengthen a movie so far that its shows overlap', async () => {
    const other = await Movie.create({ title: 'Lilo & Stitch', runtime: 108 })
    const next = { movie: other._id, screen: 'Screen 1', startsAt: inHours(50.5), price: 100 }
    await Show.create([next, { ...next, screen: 'Screen 2', startsAt: inHours(48.5) }])
    const change = (changes) => t.as('admin').patch(`/admin/movies/${t.movie.id}`).send(changes)

    const { body } = await change({ runtime: 140 }).expect(409) // 140 and 15 minutes of cleaning is over 2.5 hours
    expect(body.error).toMatchObject({ code: 'shows_overlap', message: expect.stringContaining('1 upcoming show on Screen 1') })
    expect((await Movie.findById(t.movie.id)).runtime).toBe(103)

    await change({ runtime: 130 }).expect(200)
    await Show.updateOne({ movie: other._id, screen: 'Screen 1' }, { status: 'cancelled' })
    await change({ runtime: 140 }).expect(200)
    // Two shows of the same movie can overlap each other too.
    await Show.create({ movie: t.movie._id, screen: 'Screen 1', startsAt: inHours(51), price: 100 })
    await change({ runtime: 180 }).expect(409)
  })

  it('still saves other changes to a movie whose shows already overlap', async () => {
    await Show.create({ movie: t.movie._id, screen: 'Screen 1', startsAt: inHours(49), price: 100 })
    const change = (changes) => t.as('admin').patch(`/admin/movies/${t.movie.id}`).send(changes)
    await change({ title: 'Renamed', runtime: 103 }).expect(200)
    await change({ runtime: 90 }).expect(200)
  })

  it('keeps the price of existing bookings when a show price changes', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    await t.as('admin').patch(`/admin/shows/${t.show.id}`).send({ price: 99_900 }).expect(200)
    expect((await Booking.findById(body.booking.id)).amount).toBe(25_000)
    expect((await t.book('ravi', ['A2']).expect(201)).body.booking.amount).toBe(99_900)
  })

  it('refunds everyone when a show is cancelled, even someone still paying', async () => {
    const paid = (await t.book('asha', ['A1']).expect(201)).body
    await t.webhook(t.payFor(paid).webhook).expect(200)
    const paying = (await t.book('ravi', ['A2']).expect(201)).body
    const { body } = await t.as('admin').post(`/admin/shows/${t.show.id}/cancel`).expect(200)
    expect(body).toEqual({ refundedBookings: 1 })
    await t.webhook(t.payFor(paying).webhook).expect(200)
    await expect.poll(async () => (await Booking.find()).map((b) => b.status)).toEqual(['refunded', 'refunded'])
    await t.book('asha', ['A3']).expect(404)
  })

  it('totals only paid bookings', async () => {
    const { body } = await t.book('asha', ['A1', 'A2']).expect(201)
    await t.webhook(t.payFor(body).webhook).expect(200)
    await t.book('ravi', ['A3']).expect(201)
    const stats = (await t.as('admin').get('/admin/stats')).body
    expect(stats).toEqual({ bookings: 1, seats: 2, revenue: 50_000, customers: 1, upcomingShows: 1, failedRefunds: 0 })
    const list = (await t.as('admin').get('/admin/bookings?status=paid')).body
    expect(list).toMatchObject({ total: 1, pages: 1 })
  })
})

describe('the server', () => {
  it('reports its health and unknown addresses', async () => {
    await t.as(null).get('/health').expect(200, { status: 'ok' })
    await t.as(null).get('/nothing').expect(404)
    const res = await t.as('asha').post('/bookings').set('content-type', 'application/json').send('{bad').expect(400)
    expect(res.body.error.code).toBe('invalid_request')
  })

  it('refuses demo mode in production and names missing settings', () => {
    const base = { MONGODB_URI: 'x', NODE_ENV: 'production' }
    expect(() => loadConfig({ ...base, DEMO_MODE: 'true' })).toThrow(/DEMO_MODE/)
    expect(() => loadConfig(base)).toThrow(/CLERK_SECRET_KEY[\s\S]*RAZORPAY_WEBHOOK_SECRET/)
  })
})
