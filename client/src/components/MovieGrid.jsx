import MovieCard from './MovieCard'

const MovieGrid = ({ movies }) => (
  <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
    {movies.map((movie) => (
      <MovieCard key={movie.id} movie={movie} />
    ))}
  </div>
)

export default MovieGrid
