import { useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Search as SearchIcon } from 'lucide-react'
import MovieGrid from '../components/MovieGrid'
import LoadError from '../components/LoadError'
import { useMovies } from '../lib/queries'

function describe(movies, query) {
  if (!movies) return 'Loading movies…'
  if (movies.length > 0) return `${movies.length} movies shown`
  return query ? `No movies match “${query}”.` : 'No movies are showing right now.'
}

const Movies = () => {
  const [params, setParams] = useSearchParams()
  const { state, key } = useLocation()
  const searchRef = useRef(null)
  const query = params.get('q') ?? ''
  const { data: movies, error, refetch } = useMovies(query.trim())

  // The search icon in the navbar sends people here ready to type.
  useEffect(() => {
    if (state?.focusSearch) searchRef.current.focus()
  }, [state, key])

  const handleSearch = (event) => {
    const text = event.target.value
    setParams(text ? { q: text } : {}, { replace: true })
  }

  return (
    <div className="mx-auto max-w-7xl px-6 pt-24 pb-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold">Now Showing</h1>
        <label className="flex w-full items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 focus-within:border-white sm:w-80">
          <SearchIcon className="h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
          <span className="sr-only">Search by title or genre</span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={handleSearch}
            placeholder="Search by title or genre"
            className="w-full bg-transparent outline-none placeholder:text-gray-400"
          />
        </label>
      </div>

      {error && !movies ? (
        <LoadError error={error} onRetry={refetch} />
      ) : (
        <>
          <p role="status" className={movies?.length > 0 ? 'sr-only' : 'py-16 text-center text-gray-300'}>
            {describe(movies, query)}
          </p>
          <MovieGrid movies={movies ?? []} />
        </>
      )}
    </div>
  )
}

export default Movies
