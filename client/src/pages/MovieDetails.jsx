import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayCircleIcon } from 'lucide-react'
import { assets } from '../assets/assets'
import DateSelect from '../components/DateSelect'
import FavouriteButton from '../components/FavouriteButton'
import Loading from '../components/Loading'
import LoadError from '../components/LoadError'
import { formatRuntime, formatShowDate, formatShowTime } from '../lib/format'
import { fallbackTo, tmdbImage } from '../lib/images'
import { useMovie, useShows } from '../lib/queries'
import { groupByDate } from '../lib/shows'

const DatePicker = ({ movie }) => {
  const { data: shows, error, refetch } = useShows(movie.id)
  const [chosenDate, setChosenDate] = useState(null)

  if (error && !shows) {
    return (
      <div role="alert" className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">
        <p>{error.message}</p>
        <button type="button" onClick={() => refetch()} className="mt-2 cursor-pointer underline underline-offset-4">Try again</button>
      </div>
    )
  }
  if (!shows) return <p role="status" className="mt-8 text-gray-300">Loading dates…</p>
  if (shows.length === 0) {
    return <p className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">No shows are planned for this movie yet.</p>
  }

  const schedule = groupByDate(shows)
  // The chosen date can disappear if its last show starts while the page is open.
  const day = schedule.find((item) => item.date === chosenDate) ?? schedule[0]
  const { date } = day

  return (
    <section aria-labelledby="choose-date" className="mt-8 rounded-xl border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="choose-date" className="text-lg font-semibold">Choose Date</h2>
        <Link
          to={`/movies/${movie.id}/${date}`}
          className="rounded-lg bg-primary-button px-4 py-2 text-sm font-medium whitespace-nowrap text-white transition hover:bg-primary-button-hover"
        >
          Book Now
        </Link>
      </div>
      <DateSelect dates={schedule.map((item) => item.date)} value={date} onChange={setChosenDate} />
      <p aria-live="polite" className="mt-3 text-sm text-gray-300">
        {formatShowDate(date)}: {day.shows.map((show) => formatShowTime(show.startsAt, show.timeZone)).join(', ')}
      </p>
    </section>
  )
}

const MovieDetails = () => {
  const { id } = useParams()
  const { data: movie, error, refetch } = useMovie(id)

  if (error && !movie) {
    return (
      <LoadError
        error={error}
        onRetry={refetch}
        notFoundTitle="Movie not found"
        notFoundText="This movie is not showing, or the link is wrong."
      />
    )
  }
  if (!movie) return <Loading />

  const facts = [
    movie.releaseDate.slice(0, 4),
    movie.genres.join(', '),
    formatRuntime(movie.runtime),
    movie.rating > 0 && `Rated ${movie.rating.toFixed(1)}`,
  ].filter(Boolean)
  const trailer =
    movie.trailerUrl ||
    `https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} official trailer`)}`

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 pt-24 pb-12 md:flex-row md:pt-28">
      <img
        src={tmdbImage(movie.posterUrl, 'w500') || assets.screenImage}
        alt={`${movie.title} poster`}
        className="aspect-2/3 w-full max-w-64 shrink-0 self-center rounded-2xl bg-zinc-900 object-cover md:self-start"
        onError={fallbackTo(assets.screenImage)}
      />

      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-bold">{movie.title}</h1>
        <p className="mt-2 text-sm text-gray-400">{facts.join(' · ')}</p>
        <p className="mt-4 leading-relaxed text-gray-300">{movie.overview}</p>

        <div className="mt-5 flex items-center gap-3">
          <a
            href={trailer}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium transition hover:bg-white/20"
          >
            <PlayCircleIcon className="h-5 w-5" aria-hidden="true" />
            Watch Trailer
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <FavouriteButton movie={movie} />
        </div>

        <DatePicker key={movie.id} movie={movie} />

        {movie.cast.length > 0 && (
          <section className="mt-8">
            <h2 className="font-medium">Cast</h2>
            <ul className="no-scrollbar mt-4 flex gap-6 overflow-x-auto pb-2" tabIndex={0} aria-label="Cast">
              {movie.cast.slice(0, 10).map((cast) => (
                <li key={cast.name} className="w-20 shrink-0 text-center">
                  <img
                    src={tmdbImage(cast.imageUrl, 'w185') || assets.profile}
                    alt=""
                    loading="lazy"
                    className="h-20 w-20 rounded-full bg-zinc-800 object-cover"
                    onError={fallbackTo(assets.profile)}
                  />
                  <p className="mt-2 text-xs">{cast.name}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}

export default MovieDetails
