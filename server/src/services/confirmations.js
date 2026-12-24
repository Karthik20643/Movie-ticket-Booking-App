import nodemailer from 'nodemailer'
import { Booking } from '../models/index.js'

const MINUTE = 60_000
const MAX_ATTEMPTS = 8

export function createMailer(config, logger) {
  if (!config.SMTP_URL) {
    return async ({ subject }) => logger.info({ subject }, 'Email is not set up, so this message was not sent')
  }
  const transport = nodemailer.createTransport(config.SMTP_URL)
  return (message) => transport.sendMail({ from: config.EMAIL_FROM, ...message })
}

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

export function confirmationMessage(booking, clientUrl) {
  const when = booking.startsAt.toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: booking.timeZone,
  })
  const total = new Intl.NumberFormat('en-IN', { style: 'currency', currency: booking.currency }).format(booking.amount / 100)
  const rows = [
    ['Ticket code', booking.reference],
    ['Movie', booking.movieTitle],
    ['When', when],
    ['Screen', booking.screen],
    ['Seats', booking.seats.join(', ')],
    ['Total paid', total],
  ]
  const link = new URL('/mybookings', clientUrl).href
  return {
    subject: `Your Quick Show booking ${booking.reference}`,
    text: `${rows.map(([label, value]) => `${label}: ${value}`).join('\n')}\n\nSee your bookings: ${link}\n`,
    html: `<h1>Your booking is confirmed</h1><table>${rows
      .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td><strong>${escapeHtml(value)}</strong></td></tr>`)
      .join('')}</table><p><a href="${escapeHtml(link)}">See your bookings</a></p>`,
  }
}

export function createConfirmationService({ sendMail, getEmail, clientUrl, logger, now = () => new Date() }) {
  async function sendConfirmations() {
    let sent = 0
    for (;;) {
      const booking = await Booking.findOneAndUpdate(
        {
          status: 'paid',
          'confirmation.sentAt': { $exists: false },
          'confirmation.nextAttemptAt': { $lte: now() },
          'confirmation.attempts': { $lt: MAX_ATTEMPTS },
        },
        { $inc: { 'confirmation.attempts': 1 }, 'confirmation.nextAttemptAt': new Date(now().getTime() + 5 * MINUTE) },
        { returnDocument: 'after' },
      )
      if (!booking) return sent
      try {
        const to = await getEmail(booking.userId)
        if (to) await sendMail({ to, ...confirmationMessage(booking, clientUrl) })
        await Booking.updateOne({ _id: booking._id }, { 'confirmation.sentAt': now() })
        sent += 1
      } catch (error) {
        logger.error({ err: error, booking: booking.reference }, 'A confirmation email was not sent')
      }
    }
  }
  return { sendConfirmations }
}
