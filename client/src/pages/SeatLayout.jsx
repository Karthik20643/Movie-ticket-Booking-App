import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ClockIcon } from 'lucide-react'
import { assets } from '../assets/assets'
import { useAuth } from '../auth/auth'
import BlurCircle from '../components/BlurCircle'
import Loading from '../components/Loading'
import LoadError from '../components/LoadError'
import Message from '../components/Message'
import { useApi } from '../lib/api'
import { formatPrice, formatShowDate, formatShowTime } from '../lib/format'
import { useMovie, useSeats, useShows } from '../lib/queries'
import { groupByDate, seatBlocks } from '../lib/shows'

// The API enforces the same limit.
const MAX_SEATS = 10
const NONE = []

function seatClass(isTaken, isSelected) {
  if (isTaken) return 'cursor-not-allowed border-transparent bg-zinc-700 text-zinc-400 line-through'
  if (isSelected) return 'cursor-pointer border-primary bg-primary-button text-white'
  return 'cursor-pointer border-primary/60 bg-white/5 hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50'
}

const LegendItem = ({ className, children }) => (
  <span className="flex items-center gap-2">
    <span className={`h-4 w-4 rounded border ${className}`} />
    {children}
  </span>
)

const SeatMap = ({ layout, takenSeats, seats, isReady, onToggle }) => (
  // The map keeps its size and scrolls inside this panel on narrow screens.
  <div role="group" aria-label="Seat map" tabIndex={0} className="w-full overflow-x-auto rounded-3xl border border-white/10 bg-white/5 py-6">
    <div className="mx-auto flex w-max flex-col gap-3 px-4">
      {layout.map((row) => (
        <div key={row.label} role="group" aria-label={`Row ${row.label}`} className="flex items-center gap-4">
          <span aria-hidden="true" className="w-4 text-sm font-semibold text-white/70">{row.label}</span>
          <div className="flex flex-1 justify-center gap-6">
            {seatBlocks(row).map((block) => (
              <div key={block[0]} className="flex gap-2">
                {block.map((seat) => {
                  const isTaken = takenSeats.includes(seat)
                  const isSelected = seats.includes(seat)
                  return (
                    <button
                      key={seat}
                      type="button"
                      onClick={() => onToggle(seat)}
                      disabled={!isReady || isTaken || (seats.length >= MAX_SEATS && !isSelected)}
                      aria-pressed={isSelected}
                      aria-label={isTaken ? `Seat ${seat}, taken` : `Seat ${seat}`}
                      className={`h-8 w-8 rounded-lg border text-xs transition ${seatClass(isTaken, isSelected)}`}
                    >
                      {seat}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
)

const SeatPicker = ({ movie, date, shows }) => {
  const api = useApi()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, signIn } = useAuth()
  const [show, setShow] = useState(null)
  const [chosenSeats, setChosenSeats] = useState([])
  const seatQuery = useSeats(show?.id)
  const takenSeats = seatQuery.data?.takenSeats ?? NONE
  // If someone else takes a chosen seat while this page is open, it drops out of the selection.
  const seats = chosenSeats.filter((seat) => !takenSeats.includes(seat))
  const lostSeats = chosenSeats.filter((seat) => takenSeats.includes(seat))

  const hold = useMutation({
    mutationFn: () => api.post('/bookings', { showId: show.id, seats }),
    onSuccess: ({ booking }) => navigate(`/bookings/${booking.id}`),
    onError: () => queryClient.invalidateQueries({ queryKey: ['seats', show.id] }),
  })

  // Every show has its own free seats, so a new time starts a new selection.
  const chooseShow = (next) => {
    if (next.id === show?.id) return
    setShow(next)
    setChosenSeats([])
    hold.reset()
  }

  const toggleSeat = (seat) => {
    hold.reset()
    setChosenSeats(seats.includes(seat) ? seats.filter((item) => item !== seat) : [...seats, seat].slice(0, MAX_SEATS))
  }

  const problem = hold.error?.message ?? seatQuery.error?.message

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-24 pb-12 md:px-8 lg:flex-row">
      <section aria-labelledby="show-times" className="h-max shrink-0 rounded-lg border border-primary/20 bg-primary/10 p-6 lg:sticky lg:top-24 lg:w-60">
        <h2 id="show-times" className="text-lg font-semibold">Available timings</h2>
        <div className="mt-4 flex flex-wrap gap-2 lg:flex-col">
          {shows.map((item) => {
            const isSelected = item.id === show?.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseShow(item)}
                aria-pressed={isSelected}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-left text-sm transition ${
                  isSelected ? 'bg-primary-button text-white' : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                <ClockIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {formatShowTime(item.startsAt, item.timeZone)} · {item.screen}
              </button>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="select-seats" className="relative flex min-w-0 flex-1 flex-col items-center">
        <BlurCircle top="-60px" left="0" />
        <h1 id="select-seats" className="text-center text-2xl font-semibold">Select your seats</h1>
        <p className="mt-1 mb-6 text-center text-sm text-gray-300">
          <Link to={`/moviedetails/${movie.id}`} className="underline underline-offset-4">{movie.title}</Link>
          {' · '}
          {formatShowDate(date)}
        </p>

        <img src={assets.screenImage} alt="" className="w-full max-w-2xl" />
        <p className="mt-2 mb-6 text-sm text-gray-400">SCREEN THIS SIDE</p>

        <div className="mb-6 flex flex-wrap items-center justify-center gap-4 text-sm text-gray-300">
          <LegendItem className="border-primary/60 bg-white/5">Available</LegendItem>
          <LegendItem className="border-primary bg-primary-button">Selected</LegendItem>
          <LegendItem className="border-transparent bg-zinc-700">Taken</LegendItem>
        </div>

        <SeatMap
          layout={(show ?? shows[0]).layout}
          takenSeats={takenSeats}
          seats={seats}
          isReady={Boolean(seatQuery.data) && !hold.isPending}
          onToggle={toggleSeat}
        />

        <div className="mt-6 flex w-full flex-col items-center gap-4 rounded-2xl border border-white/10 bg-zinc-900 p-5 sm:flex-row sm:justify-between">
          <div role="status" className="text-center sm:text-left">
            {!show && <p>Choose a time to see which seats are free.</p>}
            {show && seats.length === 0 && (
              <p>{formatPrice(show.price, show.currency)} a seat. Choose up to {MAX_SEATS}.</p>
            )}
            {show && seats.length > 0 && (
              <>
                <p className="text-sm text-gray-300">
                  {seats.join(', ')}
                  {seats.length >= MAX_SEATS && ` (the most you can choose is ${MAX_SEATS})`}
                </p>
                <p className="text-lg font-semibold">Total {formatPrice(seats.length * show.price, show.currency)}</p>
              </>
            )}
            {lostSeats.length > 0 && !problem && (
              <p className="mt-1 text-sm text-amber-300">Someone else has just taken {lostSeats.join(', ')}.</p>
            )}
            {problem && <p className="mt-1 text-sm text-amber-300">{problem}</p>}
          </div>
          <button
            type="button"
            onClick={() => (user ? hold.mutate() : signIn())}
            disabled={seats.length === 0 || hold.isPending}
            className="shrink-0 cursor-pointer rounded-full bg-primary-button px-8 py-3 text-sm font-medium text-white transition hover:bg-primary-button-hover disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-300"
          >
            {hold.isPending ? 'Holding your seats…' : user || seats.length === 0 ? 'Proceed' : 'Sign in to proceed'}
          </button>
        </div>
      </section>
    </div>
  )
}

const SeatLayout = () => {
  const { id, date } = useParams()
  const movieQuery = useMovie(id)
  const showsQuery = useShows(id)
  const failed = [movieQuery, showsQuery].find((query) => query.error && !query.data)

  if (failed) {
    return (
      <LoadError
        error={failed.error}
        onRetry={failed.refetch}
        notFoundTitle="Movie not found"
        notFoundText="This movie is not showing, or the link is wrong."
      />
    )
  }
  if (!movieQuery.data || !showsQuery.data) return <Loading />

  const movie = movieQuery.data
  const day = groupByDate(showsQuery.data).find((item) => item.date === date)
  if (!day) {
    return (
      <Message title="No shows on this date" linkTo={`/moviedetails/${id}`} linkText="Choose another date">
        {movie.title} has no upcoming shows on the date you chose.
      </Message>
    )
  }
  return <SeatPicker key={`${id}-${date}`} movie={movie} date={date} shows={day.shows} />
}

export default SeatLayout
