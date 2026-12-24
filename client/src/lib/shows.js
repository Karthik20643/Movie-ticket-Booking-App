import { theatreDate } from './format'

// Turns a list of shows into [{ date, shows }], in time order.
export function groupByDate(shows) {
  const days = new Map()
  for (const show of shows) {
    const date = theatreDate(show.startsAt, show.timeZone)
    days.set(date, [...(days.get(date) ?? []), show])
  }
  return [...days].map(([date, items]) => ({ date, shows: items })).sort((a, b) => a.date.localeCompare(b.date))
}

// Turns [2, 3, 2] for row A into [[A1, A2], [A3, A4, A5], [A6, A7]].
export function seatBlocks({ label, sections }) {
  let next = 1
  return sections.map((count) => {
    const start = next
    next += count
    return Array.from({ length: count }, (_, i) => `${label}${start + i}`)
  })
}

// How far a clock in the time zone is ahead of UTC at a given moment, in milliseconds.
function zoneOffset(moment, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(moment)
      .map(({ type, value }) => [type, Number(value)]),
  )
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - moment.getTime()
}

// Turns a date and time on the theatre's clock into a moment in time.
export function theatreTimeToIso(date, time, timeZone) {
  const guess = new Date(`${date}T${time}:00Z`)
  return new Date(guess.getTime() - zoneOffset(guess, timeZone)).toISOString()
}

// Every date from first to last, inclusive.
export function datesBetween(first, last) {
  const dates = []
  for (let day = new Date(`${first}T00:00:00Z`); day <= new Date(`${last}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1)) {
    dates.push(day.toISOString().slice(0, 10))
  }
  return dates
}
