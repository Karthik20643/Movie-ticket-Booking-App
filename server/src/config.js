import { z } from 'zod'

const blankToUndefined = (value) => (value === '' ? undefined : value)
const optional = (schema) => z.preprocess(blankToUndefined, schema.optional())
const flag = z.preprocess((value) => value === 'true', z.boolean())

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    CLIENT_URL: z.url().default('http://localhost:5173'),
    MONGODB_URI: z.string().min(1),
    CLERK_PUBLISHABLE_KEY: optional(z.string().startsWith('pk_')),
    CLERK_SECRET_KEY: optional(z.string().startsWith('sk_')),
    // Optional: the public key from Clerk, to check sign-ins without calling Clerk.
    CLERK_JWT_KEY: optional(z.string()),
    RAZORPAY_KEY_ID: optional(z.string()),
    RAZORPAY_KEY_SECRET: optional(z.string()),
    RAZORPAY_WEBHOOK_SECRET: optional(z.string()),
    SMTP_URL: optional(z.url()),
    EMAIL_FROM: optional(z.string()),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: z.string().default('info'),
    // Folder holding the built client, when one server delivers both.
    CLIENT_DIST: optional(z.string()),
    CSP_REPORT_ONLY: flag.default(false),
    // Demo mode replaces sign-in and payments with local stand-ins. Never for real use.
    DEMO_MODE: flag.default(false),
  })
  .superRefine((env, ctx) => {
    if (env.DEMO_MODE) {
      if (env.NODE_ENV === 'production') {
        ctx.addIssue({ code: 'custom', path: ['DEMO_MODE'], message: 'must not be used in production' })
      }
      return
    }
    for (const key of ['CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']) {
      if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'is required unless DEMO_MODE=true' })
    }
    if (env.SMTP_URL && !env.EMAIL_FROM) {
      ctx.addIssue({ code: 'custom', path: ['EMAIL_FROM'], message: 'is required when SMTP_URL is set' })
    }
  })

export function loadConfig(env = process.env) {
  const result = schema.safeParse(env)
  if (!result.success) {
    // Name the settings, but never print their values.
    const lines = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`Check the server settings:\n${lines.join('\n')}`)
  }
  return result.data
}
