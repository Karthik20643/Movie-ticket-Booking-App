import { Router } from 'express'
import { z } from 'zod'
import { notFound } from '../errors.js'
import { idParam, parse } from '../middleware/validate.js'
import { Movie, Show } from '../models/index.js'
import { movieView, showView } from '../views.js'

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function publicRoutes({ bookings }) {
  const router = Router()
  router.param('id', idParam)

  router.get('/movies', async (req, res) => {
    const { q } = parse(z.object({ q: z.string().trim().max(100).default('') }), req.query)
    const words = q.split(/\s+/).filter(Boolean).map((word) => new RegExp(escapeRegex(word), 'i'))
    const filter = { isActive: true }
    if (words.length > 0) filter.$and = words.map((word) => ({ $or: [{ title: word }, { genres: word }] }))
    const movies = await Movie.find(filter).sort({ releaseDate: -1, _id: 1 }).limit(200).lean()
    res.json({ movies: movies.map(movieView) })
  })

  router.get('/movies/:id', async (req, res) => {
    const movie = await Movie.findOne({ _id: req.params.id, isActive: true }).lean()
    if (!movie) throw notFound('This movie')
    res.json({ movie: movieView(movie) })
  })

  router.get('/movies/:id/shows', async (req, res) => {
    const shows = await Show.find({ movie: req.params.id, status: 'scheduled', startsAt: { $gt: new Date() } })
      .sort({ startsAt: 1 })
      .limit(200)
      .lean()
    res.json({ shows: shows.map(showView) })
  })

  router.get('/shows/:id/seats', async (req, res) => {
    const show = await Show.findOne({ _id: req.params.id, status: 'scheduled' }).lean()
    if (!show) throw notFound('This show')
    res.set('Cache-Control', 'no-store')
    res.json({ show: showView(show), takenSeats: await bookings.takenSeats(show._id, req.user?.id) })
  })

  return router
}
