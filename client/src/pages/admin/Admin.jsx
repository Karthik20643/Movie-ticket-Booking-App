import { NavLink, Route, Routes } from 'react-router-dom'
import Message from '../../components/Message'
import SignInRequired from '../../components/SignInRequired'
import { useAuth } from '../../auth/auth'
import ActivityPanel from './ActivityPanel'
import BookingsPanel from './BookingsPanel'
import MoviesPanel from './MoviesPanel'
import OverviewPanel from './OverviewPanel'
import ShowsPanel from './ShowsPanel'

const TABS = [
  { to: '/admin', label: 'Overview' },
  { to: '/admin/movies', label: 'Movies' },
  { to: '/admin/shows', label: 'Shows' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/activity', label: 'Activity' },
]

const AdminPages = () => {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return <Message title="Administrators only">Your account does not have access to this page.</Message>
  }
  return (
    <div className="mx-auto max-w-6xl px-6 pt-24 pb-12">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <nav aria-label="Admin" className="my-6 flex gap-2 overflow-x-auto border-b border-white/10 pb-3">
        {TABS.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/admin'}
            className={({ isActive }) => `rounded-full px-4 py-2 text-sm ${isActive ? 'bg-primary-button text-white' : 'hover:bg-white/10'}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<OverviewPanel />} />
        <Route path="movies" element={<MoviesPanel />} />
        <Route path="shows" element={<ShowsPanel />} />
        <Route path="bookings" element={<BookingsPanel />} />
        <Route path="activity" element={<ActivityPanel />} />
        <Route path="*" element={<p>There is no such admin page.</p>} />
      </Routes>
    </div>
  )
}

const Admin = () => (
  <SignInRequired>
    <AdminPages />
  </SignInRequired>
)

export default Admin
