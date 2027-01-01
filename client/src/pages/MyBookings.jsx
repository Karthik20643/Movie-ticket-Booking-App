import { useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Loading from '../components/Loading'
import LoadError from '../components/LoadError'
import Message from '../components/Message'
import SignInRequired from '../components/SignInRequired'
import { useApi } from '../lib/api'
import { canCancel, isAwaitingPayment, STATUS_TEXT } from '../lib/bookings'
import { formatDateTime, formatPrice } from '../lib/format'
import { useMyBookings } from '../lib/queries'

const linkClass = 'cursor-pointer underline underline-offset-4 disabled:opacity-50'

const BookingRow = ({ booking }) => {
  const api = useApi()
  const queryClient = useQueryClient()
  const [isAsking, setIsAsking] = useState(false)
  const [hasAsked, setHasAsked] = useState(false)
  const titleLink = useRef(null)
  const questionId = useId()
  const cancel = useMutation({
    mutationFn: () => api.post(`/bookings/${booking.id}/cancel`),
    // The buttons go away after a cancellation, so keyboard focus moves to the booking's title.
    onSuccess: () => titleLink.current?.focus(),
    onSettled: () => {
      setIsAsking(false)
      return queryClient.invalidateQueries({ queryKey: ['bookings'] })
    },
  })
  const ask = () => {
    setIsAsking(true)
    setHasAsked(true)
  }
  // Without the last two checks the button would flash up again before the new status arrives.
  const showCancel = canCancel(booking) && !isAsking && !cancel.isPending && !cancel.isSuccess
  const awaitingPayment = isAwaitingPayment(booking)
  const status = booking.status === 'pending' && !awaitingPayment ? 'expired' : booking.status

  return (
    <li className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row">
        <div>
          <h2 className="text-lg font-semibold">
            <Link ref={titleLink} to={`/bookings/${booking.id}`}>{booking.movieTitle}</Link>
          </h2>
          <p className="mt-1 text-sm text-gray-300">{formatDateTime(booking.startsAt, booking.timeZone)}</p>
          <p className="mt-1 text-sm text-gray-300">{booking.screen} · Seats {booking.seats.join(', ')}</p>
        </div>
        <div className="sm:text-right">
          <p className="font-semibold">{formatPrice(booking.amount, booking.currency)}</p>
          <p role="status" className="mt-1 text-sm text-gray-300">{STATUS_TEXT[status]}</p>
          <p className="mt-1 text-sm text-gray-400">{booking.reference}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-5 text-sm">
        {awaitingPayment && <Link to={`/bookings/${booking.id}`} className={linkClass}>Pay now</Link>}
        {showCancel && (
          // Takes focus only when it comes back after the question, not when the page opens.
          <button type="button" autoFocus={hasAsked} onClick={ask} className={linkClass}>Cancel booking</button>
        )}
        {isAsking && (
          <div role="group" aria-labelledby={questionId} className="flex flex-wrap gap-5">
            <span id={questionId}>Cancel and refund {formatPrice(booking.amount, booking.currency)}?</span>
            <button type="button" onClick={() => cancel.mutate()} disabled={cancel.isPending} className={linkClass}>
              Yes, cancel
            </button>
            <button type="button" autoFocus onClick={() => setIsAsking(false)} disabled={cancel.isPending} className={linkClass}>
              Keep it
            </button>
          </div>
        )}
      </div>
      {cancel.error && <p role="alert" className="mt-3 text-sm text-amber-300">{cancel.error.message}</p>}
    </li>
  )
}

const BookingList = () => {
  const { data: bookings, error, refetch } = useMyBookings()

  if (error && !bookings) return <LoadError error={error} onRetry={refetch} />
  if (!bookings) return <Loading />
  if (bookings.length === 0) {
    return <Message title="No bookings yet">Your tickets will appear here after you book.</Message>
  }
  return (
    <div className="mx-auto max-w-3xl px-6 pt-24 pb-12">
      <h1 className="mb-6 text-2xl font-semibold">My Bookings</h1>
      <ul className="space-y-4">
        {bookings.map((booking) => <BookingRow key={booking.id} booking={booking} />)}
      </ul>
    </div>
  )
}

const MyBookings = () => (
  <SignInRequired>
    <BookingList />
  </SignInRequired>
)

export default MyBookings
