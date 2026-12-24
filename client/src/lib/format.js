export function formatRuntime(minutes) {
  const total = Math.floor(Number(minutes))
  if (!Number.isFinite(total) || total <= 0) return ''
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ')
}

// Show times are always given in the theatre's time zone, wherever the viewer is.
export function formatShowTime(startsAt, timeZone) {
  return new Date(startsAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone })
}

// The calendar date at the theatre, as 'YYYY-MM-DD'.
export function theatreDate(startsAt, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(startsAt),
  )
}

// A show date such as '2026-01-31' is a calendar date, not a moment in time.
// Reading and formatting it in UTC stops it shifting by a day for some viewers.
function calendarDate(date, options) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}

export function formatDateParts(date) {
  return {
    day: calendarDate(date, { day: 'numeric' }),
    month: calendarDate(date, { month: 'short' }),
    weekday: calendarDate(date, { weekday: 'short' }),
  }
}

export function formatShowDate(date) {
  return calendarDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDateTime(startsAt, timeZone) {
  return `${formatShowDate(theatreDate(startsAt, timeZone))}, ${formatShowTime(startsAt, timeZone)}`
}

// Amounts arrive in the smallest unit of the currency, so 25000 is ₹250.
export function formatPrice(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100)
}
