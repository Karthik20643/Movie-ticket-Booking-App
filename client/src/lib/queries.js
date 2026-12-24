import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/auth'
import { useApi } from './api'

export function useMovies(query = '') {
  const api = useApi()
  return useQuery({
    queryKey: ['movies', query],
    queryFn: async () => (await api.get(`/movies?q=${encodeURIComponent(query)}`)).movies,
    placeholderData: keepPreviousData,
  })
}

export function useMovie(id) {
  const api = useApi()
  return useQuery({
    queryKey: ['movie', id],
    queryFn: async () => (await api.get(`/movies/${encodeURIComponent(id)}`)).movie,
  })
}

export function useShows(movieId) {
  const api = useApi()
  return useQuery({
    queryKey: ['shows', movieId],
    queryFn: async () => (await api.get(`/movies/${encodeURIComponent(movieId)}/shows`)).shows,
  })
}

export function useSeats(showId) {
  const api = useApi()
  const { user } = useAuth()
  return useQuery({
    // A user's own hold is not shown as taken to them, so the answer depends on who asks.
    queryKey: ['seats', showId, user?.id],
    queryFn: () => api.get(`/shows/${showId}/seats`),
    enabled: Boolean(showId),
    staleTime: 0,
    refetchInterval: 15_000,
  })
}

export function useBooking(id, options) {
  const api = useApi()
  const { user } = useAuth()
  return useQuery({
    queryKey: ['booking', user?.id, id],
    queryFn: () => api.get(`/bookings/${encodeURIComponent(id)}`),
    enabled: Boolean(user),
    staleTime: 0,
    ...options,
  })
}

export function useMyBookings() {
  const api = useApi()
  const { user } = useAuth()
  return useQuery({
    queryKey: ['bookings', user?.id],
    queryFn: async () => (await api.get('/bookings/me')).bookings,
    enabled: Boolean(user),
    staleTime: 0,
  })
}
