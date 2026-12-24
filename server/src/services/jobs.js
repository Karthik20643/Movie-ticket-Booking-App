const MINUTE = 60_000

// Every job is safe to repeat and to run on several servers at once.
export function startJobs({ bookings, refunds, confirmations, logger }) {
  const run = (name, work) => async () => {
    try {
      await work()
    } catch (error) {
      logger.error({ err: error, job: name }, 'A background job failed')
    }
  }
  const timers = [
    setInterval(run('expire-holds', bookings.expireHolds), MINUTE),
    setInterval(run('refunds', refunds.processRefunds), MINUTE),
    setInterval(run('confirmations', confirmations.sendConfirmations), MINUTE),
    setInterval(run('reconcile', bookings.reconcile), 10 * MINUTE),
  ]
  return () => timers.forEach(clearInterval)
}
