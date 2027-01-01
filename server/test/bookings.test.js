import { describe, expect, it } from 'vitest'
import { Booking, PaymentEvent, Refund, SeatReservation } from '../src/models/index.js'
import { sign } from '../src/payments/signature.js'
import { HOUR, useApp } from './helpers.js'

const t = useApp()
const MINUTE = 60_000

async function bookAndPay(name, seats) {
  const { body } = await t.book(name, seats).expect(201)
  await t.webhook(t.payFor(body).webhook).expect(200)
  return Booking.findById(body.booking.id)
}

describe('holding seats', () => {
  it('works out the price itself and holds the seats', async () => {
    const { body } = await t.book('asha', ['A1', 'A2']).expect(201)
    expect(body.booking).toMatchObject({ amount: 50_000, status: 'pending', seats: ['A1', 'A2'] })
    expect(body.checkout).toMatchObject({ provider: 'demo', amount: 50_000, currency: 'INR' })
    expect(await t.takenSeats('ravi')).toEqual(['A1', 'A2'])
    expect(await t.takenSeats('asha')).toEqual([]) // their own hold can be changed
  })

  it('gives a contested seat to exactly one of many people', async () => {
    const people = Array.from({ length: 12 }, (_, i) => `person${i}`)
    const results = await Promise.all(people.map((name, i) => t.book(name, ['C5', `H${i + 1}`])))
    expect(results.filter((res) => res.status === 201)).toHaveLength(1)
    expect(results.filter((res) => res.status === 409)).toHaveLength(11)
    expect(results.find((res) => res.status === 409).body.error).toMatchObject({ code: 'seats_taken', details: { seats: ['C5'] } })
    expect(await SeatReservation.countDocuments()).toBe(2) // losers hold nothing, not even their free seat
  })

  it('replaces the same person\'s earlier unpaid hold', async () => {
    await t.book('asha', ['A1']).expect(201)
    await t.book('asha', ['A1', 'B1']).expect(201)
    expect((await t.takenSeats('ravi')).sort()).toEqual(['A1', 'B1'])
    expect(await Booking.countDocuments({ status: 'pending' })).toBe(1)
  })

  it('frees seats as soon as the hold runs out, before any clean-up runs', async () => {
    await t.book('asha', ['A1']).expect(201)
    t.offset = 11 * MINUTE
    expect(await t.takenSeats('ravi')).toEqual([])
    await t.book('ravi', ['A1']).expect(201)
  })

  it('refuses bad requests', async () => {
    await t.book(null, ['A1']).expect(401)
    await t.book('asha', []).expect(400)
    await t.book('asha', ['Z9']).expect(400)
    await t.book('asha', ['A1'], 'nonsense').expect(400)
    await t.book('asha', ['A1'], t.movie.id).expect(404)
    const eleven = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => `H${n}`)
    await t.book('asha', eleven).expect(400)
    await t.as('asha').post('/bookings').send({ showId: t.show.id, seats: ['A1'], amount: 1 }).expect(400)
    t.offset = 49 * HOUR
    await t.book('asha', ['A1']).expect(409)
  })

  it('gives the seats back when the payment provider is down', async () => {
    t.payments.createOrder = async () => { throw new Error('offline') }
    const res = await t.book('asha', ['A1']).expect(502)
    expect(res.body.error.code).toBe('payment_unavailable')
    expect(await t.takenSeats('ravi')).toEqual([])
  })
})

describe('payments', () => {
  it('confirms a booking from a signed webhook, once, however often it arrives', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    const { webhook } = t.payFor(body)
    await Promise.all([t.webhook(webhook).expect(200), t.webhook(webhook).expect(200)])
    expect((await t.webhook(webhook).expect(200)).body.repeated).toBe(true)
    await t.webhook({ ...webhook, eventId: 'another-id' }).expect(200)

    const booking = await Booking.findById(body.booking.id)
    expect(booking.status).toBe('paid')
    await t.services.confirmations.sendConfirmations()
    await expect.poll(() => t.mail.length).toBe(1)
    expect(t.mail[0].text).toContain(booking.reference)
    expect(await Refund.countDocuments()).toBe(0)
    t.offset = HOUR
    expect(await t.takenSeats('ravi')).toEqual(['A1'])
  })

  it('refuses a webhook with a wrong signature', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    const { webhook } = t.payFor(body)
    await t.webhook({ ...webhook, signature: 'f'.repeat(64) }).expect(400)
    await t.webhook({ ...webhook, body: webhook.body.replace('25000', '1') }).expect(400)
    expect((await Booking.findById(body.booking.id)).status).toBe('pending')
    expect(await PaymentEvent.countDocuments()).toBe(0)
  })

  it('confirms from the browser only with a valid signature and a real payment', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    const { browser } = t.payFor(body)
    const verify = (name, data) => t.as(name).post(`/bookings/${body.booking.id}/verify`).send(data)
    await verify('asha', { ...browser, signature: 'x' }).expect(400)
    await verify('ravi', browser).expect(404)
    expect((await verify('asha', browser).expect(200)).body.booking.status).toBe('paid')
  })

  it('accepts a late payment when the seats are still free', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    t.offset = 11 * MINUTE
    await t.services.bookings.expireHolds()
    await t.webhook(t.payFor(body).webhook).expect(200)
    expect((await Booking.findById(body.booking.id)).status).toBe('paid')
    expect(await t.takenSeats('ravi')).toEqual(['A1'])
  })

  it('refunds a late payment when someone else has a seat', async () => {
    const { body } = await t.book('asha', ['A1', 'A2']).expect(201)
    t.offset = 11 * MINUTE
    const ravi = await t.book('ravi', ['A2']).expect(201)
    await t.webhook(t.payFor(body).webhook).expect(200)
    await expect.poll(async () => (await Booking.findById(body.booking.id)).status).toBe('refunded')
    expect(t.payments.refunds.size).toBe(1)
    expect(await t.takenSeats('asha')).toEqual(['A2'])
    await t.webhook(t.payFor(ravi.body).webhook).expect(200)
    expect((await Booking.findById(ravi.body.booking.id)).status).toBe('paid')
  })

  it('refunds a second payment for the same booking and keeps the ticket', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    await t.webhook(t.payFor(body).webhook).expect(200)
    await t.webhook(t.payFor(body).webhook).expect(200)
    await expect.poll(() => t.payments.refunds.size).toBe(1)
    expect((await Booking.findById(body.booking.id)).status).toBe('paid')
  })

  it('refunds a payment for the wrong amount', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    await t.webhook(t.payFor(body, 100).webhook).expect(200)
    await expect.poll(async () => (await Booking.findById(body.booking.id)).status).toBe('refunded')
    expect((await Refund.findOne()).amount).toBe(100)
  })

  it('finds a payment whose webhook never arrived', async () => {
    const { body } = await t.book('asha', ['A1']).expect(201)
    t.payFor(body)
    t.offset = 5 * MINUTE
    expect(await t.services.bookings.reconcile()).toBe(1)
    expect((await Booking.findById(body.booking.id)).status).toBe('paid')
  })
})

describe('cancelling', () => {
  it('frees the seats and refunds the money', async () => {
    const booking = await bookAndPay('asha', ['A1'])
    await t.as('ravi').post(`/bookings/${booking.id}/cancel`).expect(404)
    await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(200)
    await expect.poll(async () => (await Booking.findById(booking.id)).status).toBe('refunded')
    expect(await t.takenSeats('ravi')).toEqual([])
    await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(409)
  })

  it('is refused close to the show', async () => {
    const booking = await bookAndPay('asha', ['A1'])
    t.offset = 47 * HOUR
    const res = await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(409)
    expect(res.body.error.code).toBe('too_late')
  })

  it('keeps trying a refund that fails', async () => {
    const realRefund = t.payments.refund
    t.payments.refund = async () => { throw new Error('offline') }
    const booking = await bookAndPay('asha', ['A1'])
    await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(200)
    await expect.poll(async () => (await Refund.findOne()).lastError).toBe('offline')
    expect((await Booking.findById(booking.id)).status).toBe('refund_pending')
    t.payments.refund = realRefund
    t.offset = HOUR
    expect(await t.services.refunds.processRefunds()).toBe(1)
    expect((await Booking.findById(booking.id)).status).toBe('refunded')
  })
})

describe('a refund the bank rejects', () => {
  // The message Razorpay sends when a refund it had accepted does not go through.
  function bankRejects(paymentId) {
    const entity = { id: 'rfnd_1', payment_id: paymentId }
    const body = JSON.stringify({ event: 'refund.failed', payload: { refund: { entity } } })
    return t.webhook({ body, signature: sign('demo-only-secret', body), eventId: `evt_${paymentId}` }).expect(200)
  }
  const states = async (booking) => [(await Booking.findById(booking.id)).status, (await Refund.findOne()).status]

  it('is no longer shown as refunded, and is reported to administrators', async () => {
    const booking = await bookAndPay('asha', ['A1'])
    await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(200)
    await expect.poll(() => states(booking)).toEqual(['refunded', 'sent'])
    await bankRejects(booking.payment.paymentId)
    expect(await states(booking)).toEqual(['refund_pending', 'failed'])
    expect((await t.as('admin').get('/admin/stats')).body.failedRefunds).toBe(1)
  })

  it('stays failed when the rejection arrives before the refund request has finished', async () => {
    const booking = await bookAndPay('asha', ['A1'])
    const realRefund = t.payments.refund
    let finished = false
    t.payments.refund = async (request) => {
      const refundId = await realRefund(request)
      await bankRejects(request.paymentId)
      setTimeout(() => { finished = true }, 200)
      return refundId
    }
    await t.as('asha').post(`/bookings/${booking.id}/cancel`).expect(200)
    await expect.poll(() => finished).toBe(true)
    expect(await states(booking)).toEqual(['refund_pending', 'failed'])
  })
})

describe('privacy', () => {
  it('shows people only their own bookings', async () => {
    const booking = await bookAndPay('asha', ['A1'])
    expect((await t.as('asha').get('/bookings/me')).body.bookings).toHaveLength(1)
    expect((await t.as('ravi').get('/bookings/me')).body.bookings).toHaveLength(0)
    await t.as('ravi').get(`/bookings/${booking.id}`).expect(404)
    await t.as(null).get('/bookings/me').expect(401)
  })
})
