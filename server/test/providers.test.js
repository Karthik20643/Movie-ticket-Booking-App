import { createSign, generateKeyPairSync } from 'node:crypto'
import { createServer } from 'node:http'
import express from 'express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { clerkAuth, requireAdmin, requireUser } from '../src/middleware/auth.js'
import { confirmationMessage } from '../src/services/confirmations.js'
import { razorpayPayments } from '../src/payments/razorpay.js'
import { sign } from '../src/payments/signature.js'

describe('Clerk sign-in', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  // Clerk puts this in the header of its session tokens, to tell them from its other tokens.
  const SESSION_CATEGORY = 'cl_B7d4PD111AAA'
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  function token(claims = {}, key = privateKey) {
    const now = Math.floor(Date.now() / 1000)
    const content = `${encode({ alg: 'RS256', cat: SESSION_CATEGORY, typ: 'JWT', kid: 'ins_test' })}.${encode({
      sub: 'user_1', sid: 'sess_1', iss: 'https://example.clerk.accounts.dev', azp: 'http://localhost:5173',
      iat: now - 5, nbf: now - 5, exp: now + 60, ...claims,
    })}`
    return `${content}.${createSign('RSA-SHA256').update(content).sign(key, 'base64url')}`
  }
  const auth = clerkAuth({
    CLIENT_URL: 'http://localhost:5173',
    CLERK_PUBLISHABLE_KEY: `pk_test_${Buffer.from('example.clerk.accounts.dev$').toString('base64')}`,
    CLERK_SECRET_KEY: 'sk_test_example',
    CLERK_JWT_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
  })
  const app = express()
  app.use(...auth.middleware)
  app.get('/user', requireUser, (req, res) => res.json(req.user))
  app.get('/admin', requireAdmin, (req, res) => res.json(req.user))
  // eslint-disable-next-line no-unused-vars -- Express recognises an error handler by its four parameters
  app.use((error, req, res, next) => res.status(error.status ?? 500).json({ message: error.message }))
  const get = (path, jwt) => request(app).get(path).set(jwt ? { Authorization: `Bearer ${jwt}` } : {})

  it('accepts a valid token and reads the admin role', async () => {
    await get('/user', token()).expect(200, { id: 'user_1', isAdmin: false })
    await get('/admin', token()).expect(403)
    await get('/admin', token({ metadata: { role: 'admin' } })).expect(200)
  })

  it('refuses missing, expired, forged and foreign tokens', async () => {
    await get('/user').expect(401)
    await get('/user', token({ exp: Math.floor(Date.now() / 1000) - 3600 })).expect(401)
    await get('/user', token({}, generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey)).expect(401)
    await get('/user', token({ azp: 'https://evil.example' })).expect(401)
  })
})

describe('Razorpay', () => {
  const calls = []
  let server
  let razorpay

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      let body = ''
      for await (const chunk of req) body += chunk
      calls.push({ method: req.method, url: req.url, headers: req.headers, body: body && JSON.parse(body) })
      const payment = { id: 'pay_1', order_id: 'order_1', amount: 25_000, currency: 'INR', status: 'captured' }
      const replies = {
        '/orders': { id: 'order_1' },
        '/payments/pay_1': payment,
        '/orders/order_1/payments': { items: [{ ...payment, status: 'failed' }, payment] },
        '/payments/pay_1/refund': { id: 'rfnd_1' },
      }
      const reply = replies[req.url]
      res.writeHead(reply ? 200 : 400, { 'content-type': 'application/json' })
      res.end(JSON.stringify(reply ?? { error: { description: 'No such payment' } }))
    })
    await new Promise((resolve) => server.listen(0, resolve))
    razorpay = razorpayPayments({
      keyId: 'rzp_test_1', keySecret: 'secret', webhookSecret: 'hook', baseUrl: `http://127.0.0.1:${server.address().port}`,
    })
  })
  afterAll(() => server.close())

  it('creates an order in paise with automatic capture', async () => {
    expect(await razorpay.createOrder({ amount: 25_000, currency: 'INR', reference: 'QS-1' })).toBe('order_1')
    const call = calls.at(-1)
    expect(call.body).toEqual({ amount: 25_000, currency: 'INR', receipt: 'QS-1', capture: 'automatic' })
    expect(call.headers.authorization).toBe(`Basic ${Buffer.from('rzp_test_1:secret').toString('base64')}`)
  })

  it('reads payments and says which are captured', async () => {
    expect(await razorpay.getPayment('pay_1')).toMatchObject({ orderId: 'order_1', captured: true })
    expect((await razorpay.getOrderPayments('order_1')).map((payment) => payment.captured)).toEqual([false, true])
  })

  it('sends a key with refunds so a retry cannot refund twice', async () => {
    await razorpay.refund({ paymentId: 'pay_1', amount: 25_000, idempotencyKey: 'refund-abc123' })
    expect(calls.at(-1).headers['x-refund-idempotency']).toBe('refund-abc123')
  })

  it('reports errors', () => expect(razorpay.getPayment('missing')).rejects.toThrow(/No such payment/))

  it('checks both kinds of signature', () => {
    const signature = sign('secret', 'order_1|pay_1')
    expect(razorpay.checkoutSignatureIsValid({ orderId: 'order_1', paymentId: 'pay_1', signature })).toBe(true)
    expect(razorpay.checkoutSignatureIsValid({ orderId: 'order_2', paymentId: 'pay_1', signature })).toBe(false)
    expect(razorpay.webhookSignatureIsValid(Buffer.from('{}'), sign('hook', '{}'))).toBe(true)
    expect(razorpay.webhookSignatureIsValid(Buffer.from('{}'), undefined)).toBe(false)
  })
})

it('writes a confirmation email in theatre time, with names escaped', () => {
  const message = confirmationMessage(
    {
      reference: 'QS-ABCDEFGH', movieTitle: '<b>Film</b>', screen: 'Screen 1', seats: ['A1', 'A2'],
      startsAt: new Date('2027-01-01T13:00:00Z'), timeZone: 'Asia/Kolkata', amount: 50_000, currency: 'INR',
    },
    'https://example.com',
  )
  expect(message.text).toMatch(/6:30.pm/)
  expect(message.text).toContain('₹500.00')
  expect(message.html).toContain('&lt;b&gt;Film')
  expect(message.html).not.toContain('<b>Film')
})
