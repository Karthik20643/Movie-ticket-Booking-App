import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import FavouritesProvider from './context/FavouritesProvider'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Loading from './components/Loading'
import PageTitle from './components/PageTitle'
import ScrollToTop from './components/ScrollToTop'
import Home from './pages/Home'

const Movies = lazy(() => import('./pages/Movies'))
const MovieDetails = lazy(() => import('./pages/MovieDetails'))
const SeatLayout = lazy(() => import('./pages/SeatLayout'))
const Booking = lazy(() => import('./pages/Booking'))
const Favourite = lazy(() => import('./pages/Favourite'))
const MyBookings = lazy(() => import('./pages/MyBookings'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const Policy = lazy(() => import('./pages/Policy'))
const NotFound = lazy(() => import('./pages/NotFound'))

const App = () => (
  <FavouritesProvider>
    <ScrollToTop />
    <PageTitle />
    <Navbar />
    <main className="min-h-[80vh]">
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<Movies />} />
          <Route path="/moviedetails/:id" element={<MovieDetails />} />
          <Route path="/movies/:id/:date" element={<SeatLayout />} />
          <Route path="/bookings/:id" element={<Booking />} />
          <Route path="/mybookings" element={<MyBookings />} />
          <Route path="/favourites" element={<Favourite />} />
          <Route path="/admin/*" element={<Admin />} />
          <Route path="/privacy" element={<Policy name="privacy" />} />
          <Route path="/terms" element={<Policy name="terms" />} />
          <Route path="/refunds" element={<Policy name="refunds" />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </main>
    <Footer />
  </FavouritesProvider>
)

export default App
