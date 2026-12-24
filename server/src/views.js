import { LAYOUTS } from './rules.js'

// What the API sends. Keeping this separate stops internal fields leaking out.

export const movieView = (movie) => ({
  id: String(movie._id),
  title: movie.title,
  overview: movie.overview,
  tagline: movie.tagline,
  posterUrl: movie.posterUrl,
  backdropUrl: movie.backdropUrl,
  trailerUrl: movie.trailerUrl,
  genres: movie.genres,
  cast: movie.cast.map(({ name, imageUrl }) => ({ name, imageUrl })),
  language: movie.language,
  releaseDate: movie.releaseDate,
  runtime: movie.runtime,
  rating: movie.rating,
  isActive: movie.isActive,
})

export const showView = (show) => ({
  id: String(show._id),
  movieId: String(show.movie._id ?? show.movie),
  screen: show.screen,
  startsAt: show.startsAt.toISOString(),
  timeZone: show.timeZone,
  price: show.price,
  currency: show.currency,
  status: show.status,
  layout: LAYOUTS[show.layout],
})

export const bookingView = (booking) => ({
  id: String(booking._id),
  reference: booking.reference,
  movieTitle: booking.movieTitle,
  screen: booking.screen,
  startsAt: booking.startsAt.toISOString(),
  timeZone: booking.timeZone,
  seats: booking.seats,
  unitPrice: booking.unitPrice,
  amount: booking.amount,
  currency: booking.currency,
  status: booking.status,
  holdExpiresAt: booking.holdExpiresAt.toISOString(),
  createdAt: booking.createdAt.toISOString(),
})
