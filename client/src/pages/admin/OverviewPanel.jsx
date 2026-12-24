import { formatPrice } from '../../lib/format'
import { Problem } from './parts'
import { useAdminQuery } from './useAdmin'

const OverviewPanel = () => {
  const { data, error } = useAdminQuery('/stats')
  if (error && !data) return <Problem error={error} />
  if (!data) return <p role="status">Loading…</p>

  const figures = [
    ['Revenue', formatPrice(data.revenue)],
    ['Confirmed bookings', data.bookings],
    ['Seats sold', data.seats],
    ['Customers', data.customers],
    ['Upcoming shows', data.upcomingShows],
  ]
  return (
    <>
      {data.failedRefunds > 0 && (
        <p role="alert" className="mb-6 rounded-xl border border-amber-300 p-4 text-amber-300">
          {data.failedRefunds} refunds could not be completed. Check them in the Razorpay dashboard.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {figures.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <dt className="text-sm text-gray-400">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-gray-400">Figures leave out cancelled and refunded bookings.</p>
    </>
  )
}

export default OverviewPanel
