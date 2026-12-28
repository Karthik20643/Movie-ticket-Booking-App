import { useEffect } from 'react'
import { Route, Routes, useParams } from 'react-router-dom'
import { useMovie } from '../lib/queries'

const SITE = 'Quick Show'

const Title = ({ children }) => {
  useEffect(() => {
    document.title = children ? `${children} | ${SITE}` : SITE
  }, [children])
  return null
}

// The page asks for the same movie, so this shares its request instead of making another.
const MovieTitle = ({ prefix = '' }) => {
  const { id } = useParams()
  const { data: movie, error } = useMovie(id)
  if (movie) return <Title>{`${prefix}${movie.title}`}</Title>
  return <Title>{error?.status === 404 ? 'Movie not found' : null}</Title>
}

// Names the browser tab after the current page. Screen readers also read this out.
const PageTitle = () => (
  <Routes>
    <Route path="/" element={<Title />} />
    <Route path="/movies" element={<Title>Movies</Title>} />
    <Route path="/moviedetails/:id" element={<MovieTitle />} />
    <Route path="/movies/:id/:date" element={<MovieTitle prefix="Choose seats for " />} />
    <Route path="/bookings/:id" element={<Title>Your booking</Title>} />
    <Route path="/mybookings" element={<Title>My Bookings</Title>} />
    <Route path="/favourites" element={<Title>Favourites</Title>} />
    <Route path="/admin/*" element={<Title>Admin</Title>} />
    <Route path="/privacy" element={<Title>Privacy</Title>} />
    <Route path="/terms" element={<Title>Terms</Title>} />
    <Route path="/refunds" element={<Title>Cancellations and refunds</Title>} />
    <Route path="*" element={<Title>Page not found</Title>} />
  </Routes>
)

export default PageTitle
