import { formatDateTime, formatPrice } from '../lib/format'

const BookingFacts = ({ booking }) => {
  const rows = [
    ['Movie', booking.movieTitle],
    ['When', formatDateTime(booking.startsAt, booking.timeZone)],
    ['Screen', booking.screen],
    ['Seats', booking.seats.join(', ')],
    ['Price', `${booking.seats.length} × ${formatPrice(booking.unitPrice, booking.currency)}`],
  ]
  return (
    <dl>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 py-2">
          <dt className="text-gray-400">{label}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
      <div className="mt-2 flex justify-between gap-6 border-t border-white/10 pt-4 text-lg font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(booking.amount, booking.currency)}</dd>
      </div>
    </dl>
  )
}

export default BookingFacts
