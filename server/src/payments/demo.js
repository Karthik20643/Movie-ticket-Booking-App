import { randomBytes } from 'node:crypto'
import { sign, signatureMatches } from './signature.js'

const SECRET = 'demo-only-secret'
const newId = (prefix) => `${prefix}_demo${randomBytes(8).toString('hex')}`

// Behaves like the Razorpay module, but keeps everything in memory and moves no money.
export function demoPayments() {
  const payments = new Map()
  const refunds = new Map()

  return {
    name: 'demo',
    publicKey: 'demo',
    refunds,

    createOrder: async () => newId('order'),
    getPayment: async (paymentId) => payments.get(paymentId),
    getOrderPayments: async (orderId) => [...payments.values()].filter((payment) => payment.orderId === orderId),

    async refund({ paymentId, idempotencyKey }) {
      if (!payments.has(paymentId)) throw new Error('Unknown payment')
      if (!refunds.has(idempotencyKey)) refunds.set(idempotencyKey, newId('rfnd'))
      return refunds.get(idempotencyKey)
    },

    checkoutSignatureIsValid: ({ orderId, paymentId, signature }) =>
      signatureMatches(SECRET, `${orderId}|${paymentId}`, signature),
    webhookSignatureIsValid: (rawBody, signature) => signatureMatches(SECRET, rawBody, signature),

    // Stands in for the customer paying: returns what Razorpay would send to the browser and to the webhook.
    pay({ orderId, amount, currency }) {
      const payment = { paymentId: newId('pay'), orderId, amount, currency, captured: true }
      payments.set(payment.paymentId, payment)
      const entity = { id: payment.paymentId, order_id: orderId, amount, currency, status: 'captured' }
      const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity } } })
      return {
        browser: {
          paymentId: payment.paymentId,
          signature: sign(SECRET, `${orderId}|${payment.paymentId}`),
        },
        webhook: { body, signature: sign(SECRET, body), eventId: newId('evt') },
      }
    },
  }
}
