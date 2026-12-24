import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { assets } from '../assets/assets'
import FavouriteButton from './FavouriteButton'
import { formatRuntime } from '../lib/format'
import { fallbackTo, tmdbImage } from '../lib/images'

// The heading level depends on what the card sits under.
const MovieCard = ({ movie, heading: Heading = 'h2' }) => {
  const facts = [
    movie.releaseDate.slice(0, 4),
    movie.genres.slice(0, 2).join(', '),
    formatRuntime(movie.runtime),
  ].filter(Boolean)

  return (
    <article className="relative flex w-full flex-col overflow-hidden rounded-2xl bg-gradient-to-b from-zinc-900 to-zinc-800 shadow-xl transition-transform duration-300 hover:scale-105">
      <Link to={`/moviedetails/${movie.id}`} tabIndex={-1} aria-hidden="true">
        <img
          src={tmdbImage(movie.backdropUrl || movie.posterUrl, 'w500') || assets.screenImage}
          alt=""
          className="h-40 w-full bg-gray-800 object-cover md:h-48"
          loading="lazy"
          onError={fallbackTo(assets.screenImage)}
        />
      </Link>
      <div className="absolute top-2 right-2">
        <FavouriteButton movie={movie} />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Heading className="line-clamp-2 text-sm leading-tight font-semibold text-white md:text-base">
          <Link to={`/moviedetails/${movie.id}`}>{movie.title}</Link>
        </Heading>
        <p className="mt-2 mb-4 text-xs text-gray-400">{facts.join(' · ')}</p>

        <div className="mt-auto flex items-center justify-between gap-2">
          <Link
            to={`/moviedetails/${movie.id}`}
            aria-label={`Buy ticket for ${movie.title}`}
            className="rounded-full bg-primary-button px-4 py-2 text-sm whitespace-nowrap text-white transition hover:bg-primary-button-hover"
          >
            Buy Ticket
          </Link>
          <span className="flex items-center gap-1.5 text-sm font-medium text-gray-300">
            <Star className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="sr-only">Rating</span>
            {movie.rating.toFixed(1)}
          </span>
        </div>
      </div>
    </article>
  )
}

export default MovieCard
