import { createHmac, timingSafeEqual } from 'node:crypto'

export const sign = (secret, content) => createHmac('sha256', secret).update(content).digest('hex')

export function signatureMatches(secret, content, signature) {
  const expected = Buffer.from(sign(secret, content))
  const received = Buffer.from(String(signature ?? ''))
  return expected.length === received.length && timingSafeEqual(expected, received)
}
