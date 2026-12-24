import { createBookingService } from './bookings.js'
import { createConfirmationService } from './confirmations.js'
import { createRefundService } from './refunds.js'

export function createServices({ payments, sendMail, getEmail, clientUrl, logger, now }) {
  const refunds = createRefundService({ payments, logger, now })
  const confirmations = createConfirmationService({ sendMail, getEmail, clientUrl, logger, now })
  // Started straight away for speed. If one fails, the background jobs try again.
  const soon = (work) => () => {
    work().catch((error) => logger.error({ err: error }, 'Follow-up work failed and will be retried'))
  }
  const bookings = createBookingService({
    payments,
    logger,
    now,
    onPaid: soon(confirmations.sendConfirmations),
    onRefundDue: soon(refunds.processRefunds),
  })
  return { bookings, refunds, confirmations }
}
