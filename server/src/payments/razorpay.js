import { signatureMatches } from './signature.js'

const TIMEOUT_MS = 10_000

export function razorpayPayments({ keyId, keySecret, webhookSecret, baseUrl = 'https://api.razorpay.com/v1' }) {
  const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`

  async function call(method, path, body, headers = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { authorization, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(`Razorpay ${method} ${path} failed: ${response.status} ${data.error?.description ?? ''}`)
    }
    return data
  }

  const toPayment = (payment) => ({
    paymentId: payment.id,
    orderId: payment.order_id,
    amount: payment.amount,
    currency: payment.currency,
    captured: payment.status === 'captured',
  })

  return {
    name: 'razorpay',
    publicKey: keyId,

    async createOrder({ amount, currency, reference }) {
      const order = await call('POST', '/orders', { amount, currency, receipt: reference, capture: 'automatic' })
      return order.id
    },

    async getPayment(paymentId) {
      return toPayment(await call('GET', `/payments/${encodeURIComponent(paymentId)}`))
    },

    async getOrderPayments(orderId) {
      const { items } = await call('GET', `/orders/${encodeURIComponent(orderId)}/payments`)
      return items.map(toPayment)
    },

    // The key makes a repeated request return the first refund instead of making another.
    async refund({ paymentId, amount, idempotencyKey }) {
      const refund = await call('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, { amount }, {
        'X-Refund-Idempotency': idempotencyKey,
      })
      return refund.id
    },

    checkoutSignatureIsValid: ({ orderId, paymentId, signature }) =>
      signatureMatches(keySecret, `${orderId}|${paymentId}`, signature),

    webhookSignatureIsValid: (rawBody, signature) => signatureMatches(webhookSecret, rawBody, signature),
  }
}

// Reduces a webhook body to the parts this app acts on.
export function readWebhook(body) {
  const payment = body.payload?.payment?.entity
  const refund = body.payload?.refund?.entity
  return {
    type: body.event,
    payment: payment && {
      paymentId: payment.id,
      orderId: payment.order_id,
      amount: payment.amount,
      currency: payment.currency,
    },
    refund: refund && { refundId: refund.id, paymentId: refund.payment_id },
  }
}
