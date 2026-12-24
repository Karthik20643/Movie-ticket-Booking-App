import { useState } from 'react'
import { STATUS_TEXT } from '../../lib/bookings'
import { formatDateTime, formatPrice } from '../../lib/format'
import { Field, inputClass, plainClass, Table } from './parts'
import { useAdminQuery } from './useAdmin'

const COLUMNS = [
  { label: 'Ticket code', render: (booking) => booking.reference },
  { label: 'Movie', render: (booking) => booking.movieTitle },
  { label: 'When', render: (booking) => formatDateTime(booking.startsAt, booking.timeZone) },
  { label: 'Seats', render: (booking) => booking.seats.join(', ') },
  { label: 'Amount', render: (booking) => formatPrice(booking.amount, booking.currency) },
  { label: 'Status', render: (booking) => STATUS_TEXT[booking.status] },
  { label: 'Customer', render: (booking) => booking.userId },
]

const BookingsPanel = () => {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = useAdminQuery(`/bookings?page=${page}${status && `&status=${status}`}`)

  return (
    <>
      <Field label="Status" className="mb-4 max-w-xs">
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
          className={inputClass}
        >
          <option value="">All</option>
          {Object.entries(STATUS_TEXT).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </Field>
      <Table query={query} rows={query.data?.bookings} columns={COLUMNS} empty="No bookings match." />
      {query.data?.pages > 1 && (
        <div className="mt-4 flex items-center gap-4 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={plainClass}>Previous</button>
          Page {page} of {query.data.pages}
          <button type="button" disabled={page >= query.data.pages} onClick={() => setPage(page + 1)} className={plainClass}>Next</button>
        </div>
      )}
    </>
  )
}

export default BookingsPanel
