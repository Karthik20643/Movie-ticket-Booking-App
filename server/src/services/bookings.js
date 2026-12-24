import { randomInt } from 'node:crypto'
import mongoose from 'mongoose'
import { ApiError, conflict, isDuplicateKey, notFound } from '../errors.js'
import { Booking, Movie, Refund, SeatReservation, Show } from '../models/index.js'
import { CANCEL_CUTOFF_HOURS, HOLD_MINUTES, MAX_SEATS_PER_BOOKING, seatsIn } from '../rules.js'

const MINUTE = 60_000

// Leaves out characters that are easily confused, such as 0 and O.
const CODE_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function newReference() {
  const code = Array.from({ length: 8 }, () => CODE_CHARACTERS[randomInt(CODE_CHARACTERS.length)]).join('')
  return `QS-${code}`
}

// Runs the work in one transaction. MongoDB may run it more than once, so it must only touch the database.
const inTransaction = (work) => mongoose.connection.transaction(work)

const seatIsHeld = (now) => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] })

export function createBookingService({ payments, logger, now = () => new Date(), onPaid = () => {}, onRefundDue = () => {} }) {
  // The user's own unpaid hold does not count, so they can go back and change seats.
  async function takenSeats(showId, userId) {
    const filter = { show: showId, ...seatIsHeld(now()) }
    const reservations = await SeatReservation.find(filter).lean()
    return reservations.filter((item) => !(item.expiresAt && item.userId === userId)).map((item) => item.seat)
  }

  async function holdSeats({ userId, showId, seats }) {
    const chosen = [...new Set(seats)]
    if (chosen.length > MAX_SEATS_PER_BOOKING) {
      throw new ApiError(400, 'too_many_seats', `You can book up to ${MAX_SEATS_PER_BOOKING} seats.`)
    }
    const show = await Show.findOne({ _id: showId, status: 'scheduled' }).lean()
    if (!show) throw notFound('This show')
    if (show.startsAt <= now()) throw conflict('show_started', 'This show has already started.')
    const movie = await Movie.findOne({ _id: show.movie, isActive: true }).lean()
    if (!movie) throw notFound('This movie')
    const allSeats = seatsIn(show.layout)
    const unknown = chosen.filter((seat) => !allSeats.includes(seat))
    if (unknown.length > 0) throw new ApiError(400, 'unknown_seat', `There is no seat ${unknown.join(', ')}.`)

    const holdExpiresAt = new Date(now().getTime() + HOLD_MINUTES * MINUTE)
    let booking
    try {
      await inTransaction(async (session) => {
        // A user has one unpaid booking at a time, which stops anyone holding a whole hall.
        const earlier = await Booking.find({ userId, status: 'pending' }).session(session)
        const earlierIds = earlier.map((item) => item._id)
        await Booking.updateMany({ _id: { $in: earlierIds } }, { status: 'expired' }, { session })
        await SeatReservation.deleteMany({ booking: { $in: earlierIds } }, { session })

        // Writing to the show makes this transaction clash with an administrator cancelling it.
        const current = await Show.updateOne({ _id: show._id, status: 'scheduled' }, { $set: { updatedAt: now() } }, { session })
        if (current.matchedCount === 0) throw notFound('This show')

        await SeatReservation.deleteMany(
          { show: show._id, seat: { $in: chosen }, expiresAt: { $lte: now() } },
          { session },
        )
        ;[booking] = await Booking.create(
          [
            {
              reference: newReference(),
              userId,
              show: show._id,
              movieTitle: movie.title,
              screen: show.screen,
              startsAt: show.startsAt,
              timeZone: show.timeZone,
              seats: chosen,
              unitPrice: show.price,
              amount: show.price * chosen.length,
              currency: show.currency,
              holdExpiresAt,
            },
          ],
          { session },
        )
        await SeatReservation.insertMany(
          chosen.map((seat) => ({ show: show._id, seat, booking: booking._id, userId, expiresAt: holdExpiresAt })),
          { session },
        )
      })
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      const taken = await takenSeats(showId, userId)
      const clash = chosen.filter((seat) => taken.includes(seat))
      throw conflict('seats_taken', 'Someone else has just taken a seat you chose. Please pick again.', { seats: clash })
    }

    try {
      const orderId = await payments.createOrder({
        amount: booking.amount,
        currency: booking.currency,
        reference: booking.reference,
      })
      booking.payment.orderId = orderId
      await Booking.updateOne({ _id: booking._id }, { 'payment.orderId': orderId })
    } catch (error) {
      logger.error({ err: error, booking: booking.reference }, 'Could not create a payment order')
      await release(booking._id, 'expired')
      throw new ApiError(502, 'payment_unavailable', 'Payment is not available right now. Please try again shortly.')
    }
    return booking
  }

  // Ends an unpaid booking and frees its seats. Does nothing if it has just been paid.
  async function release(bookingId, status) {
    let released = false
    await inTransaction(async (session) => {
      const result = await Booking.updateOne({ _id: bookingId, status: 'pending' }, { status }, { session })
      released = result.modifiedCount === 1
      if (released) await SeatReservation.deleteMany({ booking: bookingId }, { session })
    })
    return released
  }

  async function requestRefund(booking, payment, reason, session) {
    await Refund.updateOne(
      { paymentId: payment.paymentId },
      { $setOnInsert: { booking: booking._id, amount: payment.amount, reason, nextAttemptAt: now() } },
      { upsert: true, session },
    )
  }

  // Called only with payments that the provider says are captured. Safe to call any number of times.
  async function confirmPayment(payment) {
    const booking = await Booking.findOne({ 'payment.orderId': payment.orderId })
    if (!booking) {
      logger.warn({ orderId: payment.orderId }, 'Payment for an unknown order')
      return null
    }
    if (booking.payment.paymentId === payment.paymentId) return booking

    let outcome
    try {
      outcome = await inTransaction((session) => settle(booking._id, payment, session))
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      // The hold ran out and someone else has a seat, so this customer gets their money back.
      outcome = await inTransaction((session) => refundInstead(booking._id, payment, 'seats_no_longer_free', session))
    }

    if (outcome === 'paid') onPaid()
    if (outcome === 'refund') onRefundDue()
    return Booking.findById(booking._id)
  }

  async function settle(bookingId, payment, session) {
    const booking = await Booking.findById(bookingId).session(session)
    if (booking.payment.paymentId === payment.paymentId) return 'unchanged'
    if (booking.payment.paymentId) {
      await requestRefund(booking, payment, 'paid_twice', session)
      return 'refund'
    }
    if (payment.amount !== booking.amount || payment.currency !== booking.currency) {
      return refundInstead(bookingId, payment, 'wrong_amount', session)
    }
    if (booking.status === 'cancelled') return refundInstead(bookingId, payment, 'booking_cancelled', session)

    const show = await Show.updateOne(
      { _id: booking.show, status: 'scheduled' },
      { $set: { updatedAt: now() } },
      { session },
    )
    if (show.matchedCount === 0) return refundInstead(bookingId, payment, 'show_cancelled', session)

    // Take the seats again from scratch: the hold may have expired and been cleaned up.
    await SeatReservation.deleteMany(
      {
        show: booking.show,
        seat: { $in: booking.seats },
        $or: [{ booking: booking._id }, { expiresAt: { $lte: now() } }],
      },
      { session },
    )
    await SeatReservation.insertMany(
      booking.seats.map((seat) => ({ show: booking.show, seat, booking: booking._id, userId: booking.userId })),
      { session },
    )
    booking.status = 'paid'
    booking.paidAt = now()
    booking.payment.paymentId = payment.paymentId
    booking.confirmation.nextAttemptAt = now()
    await booking.save({ session })
    return 'paid'
  }

  async function refundInstead(bookingId, payment, reason, session) {
    const booking = await Booking.findById(bookingId).session(session)
    if (!booking.payment.paymentId) {
      booking.status = 'refund_pending'
      booking.payment.paymentId = payment.paymentId
      await booking.save({ session })
      await SeatReservation.deleteMany({ booking: booking._id }, { session })
    }
    await requestRefund(booking, payment, reason, session)
    return 'refund'
  }

  async function cancel({ bookingId, userId }) {
    const booking = await Booking.findOne({ _id: bookingId, userId })
    if (!booking) throw notFound('This booking')
    if (booking.status === 'pending' && (await release(booking._id, 'cancelled'))) return Booking.findById(booking._id)

    const cutoff = new Date(now().getTime() + CANCEL_CUTOFF_HOURS * 60 * MINUTE)
    if (booking.startsAt <= cutoff) {
      throw conflict('too_late', `Bookings can be cancelled up to ${CANCEL_CUTOFF_HOURS} hours before the show.`)
    }
    const cancelled = await inTransaction((session) => cancelPaid(booking._id, 'cancelled_by_customer', session))
    if (!cancelled) throw conflict('not_cancellable', 'This booking can no longer be cancelled.')
    onRefundDue()
    return Booking.findById(booking._id)
  }

  async function cancelPaid(bookingId, reason, session) {
    const booking = await Booking.findOneAndUpdate(
      { _id: bookingId, status: 'paid' },
      { status: 'refund_pending' },
      { session, returnDocument: 'after' },
    )
    if (!booking) return false
    await SeatReservation.deleteMany({ booking: booking._id }, { session })
    await requestRefund(booking, { paymentId: booking.payment.paymentId, amount: booking.amount }, reason, session)
    return true
  }

  async function cancelShow(showId) {
    let affected = 0
    const cancelled = await inTransaction(async (session) => {
      affected = 0
      const result = await Show.updateOne({ _id: showId, status: 'scheduled' }, { status: 'cancelled' }, { session })
      if (result.modifiedCount === 0) return false
      const bookings = await Booking.find({ show: showId, status: { $in: ['pending', 'paid'] } }).session(session)
      for (const booking of bookings) {
        if (booking.status === 'paid') {
          await cancelPaid(booking._id, 'show_cancelled', session)
          affected += 1
        } else {
          await Booking.updateOne({ _id: booking._id }, { status: 'cancelled' }, { session })
        }
      }
      await SeatReservation.deleteMany({ show: showId }, { session })
      return true
    })
    if (!cancelled) throw conflict('not_scheduled', 'This show is already cancelled or does not exist.')
    onRefundDue()
    return { refundedBookings: affected }
  }

  async function expireHolds() {
    const overdue = await Booking.find({ status: 'pending', holdExpiresAt: { $lte: now() } }).limit(500).select('_id')
    for (const { _id } of overdue) await release(_id, 'expired')
    return overdue.length
  }

  // Asks the provider about recent unpaid orders, in case a webhook never arrived.
  async function reconcile() {
    const bookings = await Booking.find({
      status: { $in: ['pending', 'expired', 'cancelled'] },
      'payment.orderId': { $exists: true },
      'payment.paymentId': { $exists: false },
      createdAt: { $gte: new Date(now().getTime() - 24 * 60 * MINUTE), $lte: new Date(now().getTime() - 2 * MINUTE) },
    }).select('payment.orderId reference')
    let recovered = 0
    for (const booking of bookings) {
      try {
        const found = await payments.getOrderPayments(booking.payment.orderId)
        for (const payment of found.filter((item) => item.captured)) {
          await confirmPayment(payment)
          recovered += 1
        }
      } catch (error) {
        logger.error({ err: error, booking: booking.reference }, 'Could not check a payment')
      }
    }
    return recovered
  }

  return { takenSeats, holdSeats, confirmPayment, cancel, cancelShow, expireHolds, reconcile }
}
