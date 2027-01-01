import { Router } from 'express'
import { z } from 'zod'
import { conflict, isDuplicateKey, notFound } from '../errors.js'
import { requireAdmin } from '../middleware/auth.js'
import { idParam, objectId, parse } from '../middleware/validate.js'
import { AuditLog, Booking, BOOKING_STATUSES, Movie, Refund, Show } from '../models/index.js'
import { bookingView, movieView, showView } from '../views.js'

const CLEANING_MINUTES = 15
const webAddress = z.union([z.literal(''), z.url({ protocol: /^https$/ })])

const movieFields = {
  title: z.string().trim().min(1).max(200),
  overview: z.string().trim().max(2000),
  tagline: z.string().trim().max(300),
  posterUrl: webAddress,
  backdropUrl: webAddress,
  trailerUrl: webAddress,
  genres: z.array(z.string().trim().min(1).max(40)).max(10),
  cast: z.array(z.strictObject({ name: z.string().trim().min(1).max(100), imageUrl: webAddress })).max(30),
  language: z.string().trim().max(20),
  releaseDate: z.union([z.literal(''), z.iso.date()]),
  runtime: z.int().min(1).max(600),
  rating: z.number().min(0).max(10),
  isActive: z.boolean(),
}
const movieChanges = z.strictObject(movieFields).partial()
const newMovie = movieChanges.required({ title: true, runtime: true })
const price = z.int().min(100).max(10_000_000)
const newShows = z.strictObject({
  movieId: objectId,
  screen: z.string().trim().min(1).max(40),
  startsAt: z.array(z.iso.datetime({ offset: true }).transform((value) => new Date(value))).min(1).max(100),
  price,
})
const paging = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
})

export function adminRoutes({ bookings }) {
  const router = Router()
  router.use(requireAdmin)
  router.param('id', idParam)

  const record = (req, action, targetId, details) =>
    AuditLog.create({ adminId: req.user.id, action, targetId: String(targetId), details })

  router.get('/stats', async (req, res) => {
    const [totals, upcomingShows, failedRefunds] = await Promise.all([
      Booking.aggregate([
        { $match: { status: 'paid' } },
        {
          $group: {
            _id: null,
            bookings: { $sum: 1 },
            seats: { $sum: { $size: '$seats' } },
            revenue: { $sum: '$amount' },
            customers: { $addToSet: '$userId' },
          },
        },
        { $project: { _id: 0, bookings: 1, seats: 1, revenue: 1, customers: { $size: '$customers' } } },
      ]),
      Show.countDocuments({ status: 'scheduled', startsAt: { $gt: new Date() } }),
      Refund.countDocuments({ status: 'failed' }),
    ])
    res.json({ ...(totals[0] ?? { bookings: 0, seats: 0, revenue: 0, customers: 0 }), upcomingShows, failedRefunds })
  })

  router.get('/movies', async (req, res) => {
    const movies = await Movie.find().sort({ isActive: -1, title: 1 }).limit(500).lean()
    res.json({ movies: movies.map(movieView) })
  })

  router.post('/movies', async (req, res) => {
    const input = parse(newMovie, req.body)
    const movie = await Movie.create(input)
    await record(req, 'movie.create', movie._id, input)
    res.status(201).json({ movie: movieView(movie) })
  })

  router.patch('/movies/:id', async (req, res) => {
    const input = parse(movieChanges, req.body)
    if (input.isActive === false) {
      const upcoming = await Show.countDocuments({
        movie: req.params.id,
        status: 'scheduled',
        startsAt: { $gt: new Date() },
      })
      if (upcoming > 0) throw conflict('has_shows', `Cancel this movie's ${upcoming} upcoming shows before hiding it.`)
    }
    if (input.runtime !== undefined) {
      const problem = await runtimeProblem(req.params.id, input.runtime)
      if (problem) throw conflict('shows_overlap', problem)
    }
    const movie = await Movie.findByIdAndUpdate(req.params.id, input, { returnDocument: 'after', runValidators: true })
    if (!movie) throw notFound('This movie')
    await record(req, 'movie.update', movie._id, input)
    res.json({ movie: movieView(movie) })
  })

  router.get('/shows', async (req, res) => {
    const shows = await Show.find({ startsAt: { $gt: new Date() } })
      .sort({ startsAt: 1 })
      .limit(500)
      .populate('movie', 'title')
      .lean()
    res.json({ shows: shows.map((show) => ({ ...showView(show), movieTitle: show.movie?.title ?? 'Unknown movie' })) })
  })

  // Adds a movie to one screen at several times. Times that clash are reported and skipped.
  router.post('/shows', async (req, res) => {
    const input = parse(newShows, req.body)
    const movie = await Movie.findOne({ _id: input.movieId, isActive: true }).lean()
    if (!movie) throw notFound('This movie')
    const shows = []
    const skipped = []
    for (const startsAt of input.startsAt) {
      const problem = await scheduleProblem(startsAt, input.screen, movie)
      if (problem) {
        skipped.push({ startsAt, reason: problem })
        continue
      }
      try {
        shows.push(await Show.create({ movie: movie._id, screen: input.screen, startsAt, price: input.price }))
      } catch (error) {
        if (!isDuplicateKey(error)) throw error
        skipped.push({ startsAt, reason: `${input.screen} already has a show at that time.` })
      }
    }
    if (shows.length === 0) throw conflict('no_free_times', skipped[0].reason, { skipped })
    await record(req, 'show.create', movie._id, { movieTitle: movie.title, screen: input.screen, price: input.price, count: shows.length })
    res.status(201).json({ shows: shows.map(showView), skipped })
  })

  // A new price applies to new bookings only: each booking keeps the price it was made at.
  router.patch('/shows/:id', async (req, res) => {
    const input = parse(z.strictObject({ price }), req.body)
    const show = await Show.findOneAndUpdate({ _id: req.params.id, status: 'scheduled' }, input, { returnDocument: 'after' })
    if (!show) throw notFound('This show')
    await record(req, 'show.update', show._id, input)
    res.json({ show: showView(show) })
  })

  router.post('/shows/:id/cancel', async (req, res) => {
    const result = await bookings.cancelShow(req.params.id)
    await record(req, 'show.cancel', req.params.id, result)
    res.json(result)
  })

  router.get('/bookings', async (req, res) => {
    const input = parse(paging.extend({ status: z.enum(BOOKING_STATUSES).optional() }), req.query)
    const filter = input.status ? { status: input.status } : {}
    const [items, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1, _id: -1 }).skip((input.page - 1) * input.pageSize).limit(input.pageSize),
      Booking.countDocuments(filter),
    ])
    res.json({
      bookings: items.map((item) => ({ ...bookingView(item), userId: item.userId })),
      page: input.page,
      pages: Math.max(1, Math.ceil(total / input.pageSize)),
      total,
    })
  })

  router.get('/audit', async (req, res) => {
    const entries = await AuditLog.find().sort({ createdAt: -1 }).limit(100).lean()
    res.json({
      entries: entries.map(({ _id, adminId, action, targetId, details, createdAt }) => ({
        id: String(_id), adminId, action, targetId, details, createdAt,
      })),
    })
  })

  return router
}

// When a screen is free again after a show, including time to clean it.
const endOf = (start, runtime) => start.getTime() + (runtime + CLEANING_MINUTES) * 60_000

// A longer movie can run into the next show on its screen. Other edits are never blocked.
async function runtimeProblem(movieId, runtime) {
  const movie = await Movie.findById(movieId).lean()
  if (!movie || runtime <= movie.runtime) return null
  const upcoming = await Show.find({ status: 'scheduled', startsAt: { $gt: new Date() } })
    .sort({ screen: 1, startsAt: 1 })
    .select('movie screen startsAt')
    .lean()
  const clashes = upcoming.filter((show, i) => {
    const next = upcoming[i + 1]
    return (
      show.movie.equals(movie._id) &&
      next?.screen === show.screen &&
      next.startsAt.getTime() < endOf(show.startsAt, runtime)
    )
  })
  if (clashes.length === 0) return null
  const screens = [...new Set(clashes.map((show) => show.screen))].join(', ')
  return `With this runtime, ${clashes.length} upcoming ${clashes.length === 1 ? 'show' : 'shows'} on ${screens} would run into the next one. Cancel the shows that clash first.`
}

async function scheduleProblem(startsAt, screen, movie) {
  if (startsAt <= new Date()) return 'Choose a start time in the future.'
  const DAY = 24 * 60 * 60_000
  const nearby = await Show.find({
    screen,
    status: 'scheduled',
    startsAt: { $gt: new Date(startsAt.getTime() - DAY), $lt: new Date(startsAt.getTime() + DAY) },
  })
    .populate('movie', 'title runtime')
    .lean()
  const clash = nearby.find(
    (other) =>
      other.startsAt.getTime() < endOf(startsAt, movie.runtime) &&
      startsAt.getTime() < endOf(other.startsAt, other.movie?.runtime ?? 0),
  )
  return clash ? `${screen} is showing ${clash.movie?.title ?? 'another movie'} around that time.` : null
}
