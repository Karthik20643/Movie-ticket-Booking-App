import { Router } from 'express'
import { conflict, notFound } from '../errors.js'
import { requireUser } from '../middleware/auth.js'
import { idParam } from '../middleware/validate.js'
import { Booking } from '../models/index.js'

// Only mounted in demo mode: pretends that the customer completed the payment window.
export function demoRoutes({ payments }) {
  const router = Router()
  router.param('id', idParam)

  router.post('/demo/bookings/:id/pay', requireUser, async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id })
    if (!booking) throw notFound('This booking')
    if (!booking.payment.orderId || booking.payment.paymentId) throw conflict('not_payable', 'This booking cannot be paid.')
    const { browser } = payments.pay({ orderId: booking.payment.orderId, amount: booking.amount, currency: booking.currency })
    res.json(browser)
  })

  return router
}
