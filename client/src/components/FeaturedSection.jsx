import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import MovieCard from './MovieCard'
import { useMovies } from '../lib/queries'

const FeaturedSection = () => {
  const { data: movies, error, refetch } = useMovies()

  return (
    <section className="px-6 pt-8 pb-12 md:px-16 lg:px-24 xl:px-44">
      <div className="flex items-center justify-between pb-6">
        <h2 className="text-lg font-semibold text-white">Now Showing</h2>
        <Link
          to="/movies"
          aria-label="View all movies"
          className="inline-flex items-center gap-2 rounded-full bg-primary-button px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-button-hover"
        >
          View All
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {movies?.slice(0, 8).map((movie) => (
          <MovieCard key={movie.id} movie={movie} heading="h3" />
        ))}
      </div>
      {!movies && !error && <p role="status" className="py-16 text-center text-gray-300">Loading movies…</p>}
      {movies?.length === 0 && <p className="py-16 text-center text-gray-300">No movies are showing right now.</p>}
      {error && (
        <div role="alert" className="py-16 text-center text-gray-300">
          <p>{error.message}</p>
          <button type="button" onClick={() => refetch()} className="mt-4 cursor-pointer underline underline-offset-4">
            Try again
          </button>
        </div>
      )}

      <div className="mt-10 flex justify-center">
        <Link
          to="/movies"
          className="rounded-full bg-primary-button px-10 py-3.5 text-sm font-medium text-white transition hover:bg-primary-button-hover"
        >
          Show more
        </Link>
      </div>
    </section>
  )
}

export default FeaturedSection
