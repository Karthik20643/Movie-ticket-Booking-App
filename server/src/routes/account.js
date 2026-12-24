import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { ApiError, notFound } from '../errors.js'
import { requireUser } from '../middleware/auth.js'
import { idParam, objectId, parse } from '../middleware/validate.js'
import { Booking, Favourite, Movie } from '../models/index.js'
import { bookingView } from '../views.js'

export function accountRoutes({ bookings, payments }) {
  const router = Router()
  router.param('id', idParam)

  const bookingLimit = rateLimit({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => req.user.id,
    handler: () => {
      throw new ApiError(429, 'too_many_requests', 'Please wait a minute and try again.')
    },
  })

  // Everything the browser needs to open the payment window, only while the seats are held.
  const checkoutFor = (booking) =>
    booking.status === 'pending' && booking.payment.orderId && booking.holdExpiresAt > new Date()
      ? {
          provider: payments.name,
          key: payments.publicKey,
          orderId: booking.payment.orderId,
          amount: booking.amount,
          currency: booking.currency,
        }
      : null

  const findOwn = async (req) => {
    const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id })
    if (!booking) throw notFound('This booking')
    return booking
  }

  router.get('/me', requireUser, (req, res) => res.json({ user: req.user }))

  router.post('/bookings', requireUser, bookingLimit, async (req, res) => {
    const input = parse(
      z.strictObject({ showId: objectId, seats: z.array(z.string().max(4)).min(1).max(50) }),
      req.body,
    )
    const booking = await bookings.holdSeats({ userId: req.user.id, ...input })
    res.status(201).json({ booking: bookingView(booking), checkout: checkoutFor(booking) })
  })

  router.get('/bookings/me', requireUser, async (req, res) => {
    const items = await Booking.find({ userId: req.user.id, status: { $ne: 'expired' } }).sort({ createdAt: -1 }).limit(100)
    res.json({ bookings: items.map(bookingView) })
  })

  router.get('/bookings/:id', requireUser, async (req, res) => {
    const booking = await findOwn(req)
    res.json({ booking: bookingView(booking), checkout: checkoutFor(booking) })
  })

  // The browser reports a payment here so the ticket appears at once. Nothing it says is trusted:
  // the signature is checked, and the provider is asked whether the money really arrived.
  router.post('/bookings/:id/verify', requireUser, bookingLimit, async (req, res) => {
    const input = parse(z.strictObject({ paymentId: z.string().max(100), signature: z.string().max(200) }), req.body)
    const booking = await findOwn(req)
    const orderId = booking.payment.orderId
    if (!orderId || !payments.checkoutSignatureIsValid({ orderId, ...input })) {
      throw new ApiError(400, 'invalid_signature', 'This payment could not be verified.')
    }
    const payment = await payments.getPayment(input.paymentId)
    const isPaid = payment?.captured && payment.orderId === orderId
    const updated = isPaid ? await bookings.confirmPayment(payment) : booking
    res.json({ booking: bookingView(updated) })
  })

  router.post('/bookings/:id/cancel', requireUser, bookingLimit, async (req, res) => {
    const booking = await bookings.cancel({ bookingId: req.params.id, userId: req.user.id })
    res.json({ booking: bookingView(booking) })
  })

  router.get('/favourites', requireUser, async (req, res) => {
    const favourites = await Favourite.find({ userId: req.user.id }).lean()
    res.json({ movieIds: favourites.map((item) => String(item.movie)) })
  })

  router.put('/favourites/:id', requireUser, async (req, res) => {
    if (!(await Movie.exists({ _id: req.params.id }))) throw notFound('This movie')
    const key = { userId: req.user.id, movie: req.params.id }
    await Favourite.updateOne(key, { $setOnInsert: key }, { upsert: true })
    res.status(204).end()
  })

  router.delete('/favourites/:id', requireUser, async (req, res) => {
    await Favourite.deleteOne({ userId: req.user.id, movie: req.params.id })
    res.status(204).end()
  })

  return router
}
