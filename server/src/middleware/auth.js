import { clerkClient, clerkMiddleware, getAuth } from '@clerk/express'
import { ApiError } from '../errors.js'

// Both versions set req.user to { id, isAdmin } or null, and can look up an email address.

export function clerkAuth(config) {
  const verify = clerkMiddleware({
    publishableKey: config.CLERK_PUBLISHABLE_KEY,
    secretKey: config.CLERK_SECRET_KEY,
    jwtKey: config.CLERK_JWT_KEY,
    authorizedParties: [new URL(config.CLIENT_URL).origin],
  })
  return {
    middleware: [
      verify,
      (req, res, next) => {
        const { userId, sessionClaims } = getAuth(req)
        req.user = userId ? { id: userId, isAdmin: sessionClaims?.metadata?.role === 'admin' } : null
        next()
      },
    ],
    async getEmail(userId) {
      const user = await clerkClient.users.getUser(userId)
      return user.primaryEmailAddress?.emailAddress ?? null
    },
  }
}

// Accepts "Bearer demo:<name>" without any proof. config.js refuses demo mode in production.
export function demoAuth() {
  return {
    middleware: [
      (req, res, next) => {
        const name = /^Bearer demo:([a-z0-9-]{1,40})$/.exec(req.get('authorization') ?? '')?.[1]
        req.user = name ? { id: `demo_${name}`, isAdmin: name === 'admin' } : null
        next()
      },
    ],
    getEmail: async (userId) => `${userId}@example.com`,
  }
}

export function requireUser(req, res, next) {
  if (!req.user) throw new ApiError(401, 'signed_out', 'Please sign in first.')
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user) throw new ApiError(401, 'signed_out', 'Please sign in first.')
  if (!req.user.isAdmin) throw new ApiError(403, 'forbidden', 'Only an administrator can do this.')
  next()
}
