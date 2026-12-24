import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import BookingFacts from '../components/BookingFacts'
import Loading from '../components/Loading'
import LoadError from '../components/LoadError'
import SignInRequired from '../components/SignInRequired'
import { useApi } from '../lib/api'
import { isAwaitingPayment, STATUS_TEXT } from '../lib/bookings'
import { formatPrice } from '../lib/format'
import { payWithRazorpay } from '../lib/payment'
import { useBooking } from '../lib/queries'

const buttonClass =
  'cursor-pointer rounded-full bg-primary-button px-6 py-3 font-medium text-white transition hover:bg-primary-button-hover disabled:cursor-not-allowed disabled:bg-zinc-700'

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

const Checkout = ({ booking, checkout, onPaymentSent }) => {
  const api = useApi()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const now = useNow()
  const secondsLeft = Math.max(0, Math.floor((new Date(booking.holdExpiresAt).getTime() - now) / 1000))
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['booking'] })

  const pay = useMutation({
    mutationFn: async () => {
      const result =
        checkout.provider === 'demo'
          ? await api.post(`/demo/bookings/${booking.id}/pay`)
          : await payWithRazorpay({ checkout, booking })
      if (!result) return
      // From here the money may have moved, so keep checking even if this request fails.
      onPaymentSent()
      await api.post(`/bookings/${booking.id}/verify`, result)
    },
    onSettled: refresh,
  })

  const release = useMutation({
    mutationFn: () => api.post(`/bookings/${booking.id}/cancel`),
    onSuccess: () => navigate('/movies'),
    onError: refresh,
  })

  const problem = pay.error?.message ?? release.error?.message

  return (
    <>
      <p className="mt-6 text-center">
        Your seats are held for{' '}
        <span className="font-semibold tabular-nums">
          {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
        </span>
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <button type="button" onClick={() => pay.mutate()} disabled={pay.isPending || release.isPending} className={buttonClass}>
          {pay.isPending ? 'Waiting for payment…' : `Pay ${formatPrice(booking.amount, booking.currency)}`}
        </button>
        <button
          type="button"
          onClick={() => release.mutate()}
          disabled={pay.isPending || release.isPending}
          className="cursor-pointer py-2 text-sm underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Give up these seats
        </button>
      </div>
      {problem && <p role="alert" className="mt-4 text-center text-amber-300">{problem}</p>}
    </>
  )
}

const HEADINGS = {
  paid: ['Your booking is confirmed', 'Show this ticket code at the entrance.'],
  cancelled: ['Booking cancelled', 'These seats have been released.'],
  refund_pending: ['Your refund is in progress', 'We are returning your money. Banks usually take a few working days.'],
  refunded: ['Your money has been refunded', 'It can take a few working days to reach your account.'],
}

const BookingDetails = () => {
  const { id } = useParams()
  const [paymentSent, setPaymentSent] = useState(false)
  const { data, error, refetch } = useBooking(id, {
    refetchInterval: ({ state }) => {
      const status = state.data?.booking.status
      if (status === 'refund_pending') return 10_000
      return paymentSent && (status === 'pending' || status === 'expired') ? 3000 : false
    },
  })
  const now = useNow()

  if (error && !data) return <LoadError error={error} onRetry={refetch} notFoundTitle="Booking not found" />
  if (!data) return <Loading />

  const { booking, checkout } = data
  const canPay = checkout && isAwaitingPayment(booking, now)
  let [title, text] = HEADINGS[booking.status] ?? [
    'Your seats are no longer held',
    'The time to pay ran out. If you did pay, this page will update, or your money will be returned.',
  ]
  if (canPay) [title, text] = ['Review and pay', null]
  if (paymentSent && ['pending', 'expired'].includes(booking.status)) {
    ;[title, text] = ['Checking your payment', 'This usually takes a few seconds. You can also find it under My Bookings.']
  }

  return (
    <div className="mx-auto max-w-xl px-6 pt-28 pb-12">
      <div role="status">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {text && <p className="mt-2 text-gray-300">{text}</p>}
      </div>
      {booking.status === 'paid' && (
        <p className="mt-6 rounded-2xl border border-dashed border-primary bg-primary/10 p-5 text-center">
          <span className="block text-sm text-gray-300">Ticket code</span>
          <span className="text-2xl font-bold tracking-widest">{booking.reference}</span>
        </p>
      )}
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-6">
        <BookingFacts booking={booking} />
        <p className="mt-4 text-sm text-gray-400">
          {STATUS_TEXT[booking.status === 'pending' && !canPay ? 'expired' : booking.status]} · {booking.reference}
        </p>
      </div>
      {canPay && !paymentSent ? (
        <Checkout booking={booking} checkout={checkout} onPaymentSent={() => setPaymentSent(true)} />
      ) : (
        <Link to="/mybookings" className="mt-6 inline-block underline underline-offset-4">See all my bookings</Link>
      )}
    </div>
  )
}

const Booking = () => (
  <SignInRequired>
    <BookingDetails />
  </SignInRequired>
)

export default Booking
