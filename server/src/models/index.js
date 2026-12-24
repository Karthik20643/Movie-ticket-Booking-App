import mongoose from 'mongoose'
import { CURRENCY, LAYOUTS, THEATRE_TIME_ZONE } from '../rules.js'

const { Schema, model } = mongoose
const { ObjectId } = Schema.Types

const movieSchema = new Schema(
  {
    // Set when a movie comes from another catalogue, so importing twice cannot duplicate it.
    externalId: { type: String, index: { unique: true, sparse: true } },
    title: { type: String, required: true, trim: true },
    overview: { type: String, default: '' },
    tagline: { type: String, default: '' },
    posterUrl: { type: String, default: '' },
    backdropUrl: { type: String, default: '' },
    trailerUrl: { type: String, default: '' },
    genres: { type: [String], default: [] },
    cast: { type: [{ _id: false, name: String, imageUrl: String }], default: [] },
    language: { type: String, default: 'en' },
    releaseDate: { type: String, default: '' }, // calendar date, YYYY-MM-DD
    runtime: { type: Number, required: true, min: 1 }, // minutes
    rating: { type: Number, default: 0, min: 0, max: 10 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
)

const showSchema = new Schema(
  {
    movie: { type: ObjectId, ref: 'Movie', required: true },
    screen: { type: String, required: true, trim: true },
    startsAt: { type: Date, required: true },
    timeZone: { type: String, default: THEATRE_TIME_ZONE },
    layout: { type: String, enum: Object.keys(LAYOUTS), default: 'standard' },
    price: { type: Number, required: true, min: 100 }, // smallest unit, so 25000 is ₹250
    currency: { type: String, default: CURRENCY },
    status: { type: String, enum: ['scheduled', 'cancelled'], default: 'scheduled' },
  },
  { timestamps: true },
)
showSchema.index({ movie: 1, startsAt: 1 })
showSchema.index({ screen: 1, startsAt: 1 }, { unique: true, partialFilterExpression: { status: 'scheduled' } })

export const BOOKING_STATUSES = ['pending', 'paid', 'expired', 'cancelled', 'refund_pending', 'refunded']

const bookingSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true }, // the ticket code
    userId: { type: String, required: true },
    show: { type: ObjectId, ref: 'Show', required: true, index: true },
    // Copied at booking time, so later edits to a movie do not rewrite old tickets.
    movieTitle: { type: String, required: true },
    screen: { type: String, required: true },
    startsAt: { type: Date, required: true },
    timeZone: { type: String, required: true },
    seats: { type: [String], required: true },
    unitPrice: { type: Number, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending' },
    holdExpiresAt: { type: Date, required: true },
    paidAt: Date,
    payment: {
      orderId: String,
      paymentId: String,
    },
    confirmation: {
      sentAt: Date,
      attempts: { type: Number, default: 0 },
      nextAttemptAt: Date,
    },
  },
  { timestamps: true },
)
bookingSchema.index({ userId: 1, createdAt: -1 })
bookingSchema.index({ status: 1, holdExpiresAt: 1 })
bookingSchema.index({ 'payment.orderId': 1 }, { unique: true, partialFilterExpression: { 'payment.orderId': { $type: 'string' } } })

// One document per held or sold seat. The unique index is what makes double booking impossible.
const seatReservationSchema = new Schema({
  show: { type: ObjectId, ref: 'Show', required: true },
  seat: { type: String, required: true },
  booking: { type: ObjectId, ref: 'Booking', required: true, index: true },
  userId: { type: String, required: true },
  expiresAt: Date, // absent once the seat is paid for
})
seatReservationSchema.index({ show: 1, seat: 1 }, { unique: true })
// Tidies up abandoned holds. The code also checks expiresAt, because this can run late.
seatReservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

// Each captured payment can be refunded once, in full. The background job retries until it succeeds.
const refundSchema = new Schema(
  {
    paymentId: { type: String, required: true, unique: true },
    booking: { type: ObjectId, ref: 'Booking', required: true },
    amount: { type: Number, required: true },
    reason: { type: String, required: true },
    refundId: String,
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lastError: String,
  },
  { timestamps: true },
)
refundSchema.index({ status: 1, nextAttemptAt: 1 })

const favouriteSchema = new Schema(
  { userId: { type: String, required: true }, movie: { type: ObjectId, ref: 'Movie', required: true } },
  { timestamps: true },
)
favouriteSchema.index({ userId: 1, movie: 1 }, { unique: true })

const paymentEventSchema = new Schema(
  { eventId: { type: String, required: true, unique: true }, type: String },
  { timestamps: true },
)

const auditLogSchema = new Schema(
  {
    adminId: { type: String, required: true },
    action: { type: String, required: true },
    targetId: String,
    details: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)
auditLogSchema.index({ createdAt: -1 })

export const Movie = model('Movie', movieSchema)
export const Show = model('Show', showSchema)
export const Booking = model('Booking', bookingSchema)
export const SeatReservation = model('SeatReservation', seatReservationSchema)
export const Refund = model('Refund', refundSchema)
export const Favourite = model('Favourite', favouriteSchema)
export const PaymentEvent = model('PaymentEvent', paymentEventSchema)
export const AuditLog = model('AuditLog', auditLogSchema)
