export const STATUS_TEXT = {
  pending: 'Waiting for payment',
  paid: 'Confirmed',
  expired: 'Expired',
  cancelled: 'Cancelled',
  refund_pending: 'Refund in progress',
  refunded: 'Refunded',
}

export const isAwaitingPayment = (booking, now = Date.now()) =>
  booking.status === 'pending' && new Date(booking.holdExpiresAt).getTime() > now

// The API makes the final decision, using the same two-hour rule.
export const canCancel = (booking, now = Date.now()) =>
  booking.status === 'paid' && new Date(booking.startsAt).getTime() - now > 2 * 60 * 60_000
