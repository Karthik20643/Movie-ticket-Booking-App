import Message from '../components/Message'
import MovieGrid from '../components/MovieGrid'
import { useFavourites } from '../context/favourites'
import LoadError from '../components/LoadError'
import Loading from '../components/Loading'
import { useMovies } from '../lib/queries'

const Favourite = () => {
  const { isFavourite } = useFavourites()
  const { data, error, refetch } = useMovies()

  if (error && !data) return <LoadError error={error} onRetry={refetch} />
  if (!data) return <Loading />

  const movies = data.filter((movie) => isFavourite(movie.id))

  if (movies.length === 0) {
    return <Message title="No favourites yet">Press the heart on a movie to save it here.</Message>
  }

  return (
    <div className="mx-auto max-w-7xl px-6 pt-24 pb-12">
      <h1 className="mb-8 text-2xl font-semibold">Your favourites</h1>
      <MovieGrid movies={movies} />
    </div>
  )
}

export default Favourite
