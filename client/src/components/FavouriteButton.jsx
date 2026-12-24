import { Heart } from 'lucide-react'
import { useFavourites } from '../context/favourites'

const FavouriteButton = ({ movie }) => {
  const { isFavourite, toggleFavourite } = useFavourites()
  const saved = isFavourite(movie.id)

  return (
    <button
      type="button"
      onClick={() => toggleFavourite(movie.id)}
      aria-pressed={saved}
      aria-label={`Favourite ${movie.title}`}
      className="cursor-pointer rounded-full bg-black/60 p-2 transition hover:bg-black/80"
    >
      <Heart className={`h-5 w-5 ${saved ? 'fill-primary text-primary' : 'text-white'}`} aria-hidden="true" />
    </button>
  )
}

export default FavouriteButton
