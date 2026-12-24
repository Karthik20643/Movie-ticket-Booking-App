import { describe, expect, it } from 'vitest'
import { canCancel, isAwaitingPayment } from './bookings'
import { formatDateParts, formatDateTime, formatPrice, formatRuntime, formatShowDate, formatShowTime } from './format'
import { tmdbImage } from './images'
import { datesBetween, groupByDate, seatBlocks, theatreTimeToIso } from './shows'

const INDIA = 'Asia/Kolkata'

describe('dates and times', () => {
  it('uses the theatre clock, wherever the viewer is', () => {
    // 20:00 UTC is already 01:30 the next day in India
    expect(formatDateTime('2026-12-30T20:00:00Z', INDIA)).toBe('Thursday, 31 December 2026, 01:30 AM')
    expect(formatShowTime('2026-12-31T13:00:00Z', INDIA)).toBe('06:30 PM')
  })

  it('keeps calendar dates in every time zone', () => {
    expect(formatDateParts('2026-07-24')).toEqual({ day: '24', month: 'Jul', weekday: 'Fri' })
    expect(formatShowDate('2026-07-24')).toContain('24 July 2026')
  })

  it('groups shows by theatre date', () => {
    const show = (id, startsAt) => ({ id, startsAt, timeZone: INDIA })
    const days = groupByDate([show(1, '2026-12-30T10:00:00Z'), show(2, '2026-12-30T20:00:00Z'), show(3, '2026-12-31T04:30:00Z')])
    expect(days.map((day) => [day.date, day.shows.map((item) => item.id)])).toEqual([['2026-12-30', [1]], ['2026-12-31', [2, 3]]])
  })

  it('turns a theatre time into a moment', () => {
    expect(theatreTimeToIso('2026-12-31', '18:30', INDIA)).toBe('2026-12-31T13:00:00.000Z')
    expect(theatreTimeToIso('2026-07-01', '10:00', 'America/New_York')).toBe('2026-07-01T14:00:00.000Z')
  })

  it('lists dates across a month end', () => {
    expect(datesBetween('2026-01-31', '2026-02-02')).toEqual(['2026-01-31', '2026-02-01', '2026-02-02'])
    expect(datesBetween('2026-02-02', '2026-02-01')).toEqual([])
  })
})

it.each([[102, '1h 42m'], [120, '2h'], [45, '45m'], [0, ''], [undefined, '']])('formats runtime %s', (minutes, text) => {
  expect(formatRuntime(minutes)).toBe(text)
})

it('formats amounts given in paise', () => {
  expect(formatPrice(125_000)).toBe('₹1,250')
  expect(formatPrice(125_050)).toBe('₹1,250.50')
})

it('numbers seats across aisles', () => {
  expect(seatBlocks({ label: 'A', sections: [2, 1] })).toEqual([['A1', 'A2'], ['A3']])
})

it('asks TMDB for smaller pictures and leaves other addresses alone', () => {
  expect(tmdbImage('https://image.tmdb.org/t/p/original/a.jpg', 'w500')).toBe('https://image.tmdb.org/t/p/w500/a.jpg')
  expect(tmdbImage('https://example.com/a.jpg', 'w500')).toBe('https://example.com/a.jpg')
})

it('knows when a booking can be paid or cancelled', () => {
  const now = Date.parse('2026-12-31T10:00:00Z')
  expect(isAwaitingPayment({ status: 'pending', holdExpiresAt: '2026-12-31T10:01:00Z' }, now)).toBe(true)
  expect(isAwaitingPayment({ status: 'pending', holdExpiresAt: '2026-12-31T09:59:00Z' }, now)).toBe(false)
  expect(canCancel({ status: 'paid', startsAt: '2026-12-31T12:01:00Z' }, now)).toBe(true)
  expect(canCancel({ status: 'paid', startsAt: '2026-12-31T11:59:00Z' }, now)).toBe(false)
})
