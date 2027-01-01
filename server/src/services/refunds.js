import { Booking, Refund } from '../models/index.js'

const MINUTE = 60_000
const LEASE = 2 * MINUTE
const MAX_ATTEMPTS = 12

export function createRefundService({ payments, logger, now = () => new Date() }) {
  // Claims one refund at a time, so two servers never work on the same one together.
  async function processRefunds() {
    let sent = 0
    for (;;) {
      const refund = await Refund.findOneAndUpdate(
        { status: 'pending', nextAttemptAt: { $lte: now() } },
        { $inc: { attempts: 1 }, nextAttemptAt: new Date(now().getTime() + LEASE) },
        { returnDocument: 'after', sort: { nextAttemptAt: 1 } },
      )
      if (!refund) return sent
      try {
        const refundId = await payments.refund({
          paymentId: refund.paymentId,
          amount: refund.amount,
          idempotencyKey: `refund-${refund._id}`,
        })
        // The bank's rejection can arrive before this line runs. It must not be overwritten.
        const saved = await Refund.updateOne(
          { _id: refund._id, status: 'pending' },
          { status: 'sent', refundId, $unset: { lastError: 1 } },
        )
        if (saved.matchedCount === 0) continue
        await Booking.updateOne({ 'payment.paymentId': refund.paymentId, status: 'refund_pending' }, { status: 'refunded' })
        sent += 1
      } catch (error) {
        const givingUp = refund.attempts >= MAX_ATTEMPTS
        const wait = Math.min(2 ** refund.attempts, 240) * MINUTE
        await Refund.updateOne(
          { _id: refund._id, status: 'pending' },
          { status: givingUp ? 'failed' : 'pending', nextAttemptAt: new Date(now().getTime() + wait), lastError: error.message },
        )
        logger.error({ err: error, paymentId: refund.paymentId, givingUp }, 'A refund did not go through')
      }
    }
  }

  // The provider can accept a refund and later report that the bank rejected it.
  async function markFailed(paymentId) {
    const refund = await Refund.findOneAndUpdate({ paymentId }, { status: 'failed', lastError: 'Rejected by the bank' })
    if (!refund) return
    await Booking.updateOne({ 'payment.paymentId': paymentId, status: 'refunded' }, { status: 'refund_pending' })
    logger.error({ paymentId }, 'The bank rejected a refund. It needs attention in the Razorpay dashboard.')
  }

  return { processRefunds, markFailed }
}
