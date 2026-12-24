import pino from 'pino'
import { createApp } from './app.js'
import { loadConfig } from './config.js'
import { connectDatabase, disconnectDatabase } from './db.js'
import { clerkAuth, demoAuth } from './middleware/auth.js'
import { demoPayments } from './payments/demo.js'
import { razorpayPayments } from './payments/razorpay.js'
import { createMailer } from './services/confirmations.js'
import { createServices } from './services/index.js'
import { startJobs } from './services/jobs.js'

const config = loadConfig()
const logger = pino({ level: config.LOG_LEVEL })
if (config.DEMO_MODE) logger.warn('DEMO MODE: sign-in is not checked and no money moves')

const auth = config.DEMO_MODE ? demoAuth() : clerkAuth(config)
const payments = config.DEMO_MODE
  ? demoPayments()
  : razorpayPayments({
      keyId: config.RAZORPAY_KEY_ID,
      keySecret: config.RAZORPAY_KEY_SECRET,
      webhookSecret: config.RAZORPAY_WEBHOOK_SECRET,
    })

await connectDatabase(config.MONGODB_URI)
const services = createServices({
  payments,
  sendMail: createMailer(config, logger),
  getEmail: auth.getEmail,
  clientUrl: config.CLIENT_URL,
  logger,
})
const app = createApp({ config, auth, payments, ...services, logger })
const stopJobs = startJobs({ ...services, logger })
const server = app.listen(config.PORT, () => logger.info(`Listening on port ${config.PORT}`))

let stopping = false
async function stop(signal) {
  if (stopping) return
  stopping = true
  logger.info({ signal }, 'Shutting down')
  stopJobs()
  // Let current requests finish, but do not wait for ever.
  setTimeout(() => process.exit(1), 10_000).unref()
  server.close(async () => {
    await disconnectDatabase()
    process.exit(0)
  })
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
