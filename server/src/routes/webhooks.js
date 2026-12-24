import express, { Router } from 'express'
import { ApiError, isDuplicateKey } from '../errors.js'
import { PaymentEvent } from '../models/index.js'
import { readWebhook } from '../payments/razorpay.js'

// The signature covers the exact bytes sent, so this route must see the body before it is parsed.
export function webhookRoutes({ bookings, refunds, payments, logger }) {
  const router = Router()

  router.post('/webhooks/payments', express.raw({ type: '*/*', limit: '200kb' }), async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
    if (!payments.webhookSignatureIsValid(rawBody, req.get('x-razorpay-signature'))) {
      throw new ApiError(400, 'invalid_signature', 'The signature does not match.')
    }
    const eventId = req.get('x-razorpay-event-id')
    if (eventId && (await PaymentEvent.exists({ eventId }))) return res.json({ received: true, repeated: true })

    const { type, payment, refund } = readWebhook(JSON.parse(rawBody.toString('utf8')))
    if ((type === 'payment.captured' || type === 'order.paid') && payment) await bookings.confirmPayment(payment)
    if (type === 'refund.failed' && refund) await refunds.markFailed(refund.paymentId)

    // Recorded last: if anything above fails, the provider sends the event again.
    if (eventId) {
      await PaymentEvent.create({ eventId, type }).catch((error) => {
        if (!isDuplicateKey(error)) throw error
      })
    }
    logger.info({ type, eventId }, 'Payment event handled')
    res.json({ received: true })
  })

  return router
}
