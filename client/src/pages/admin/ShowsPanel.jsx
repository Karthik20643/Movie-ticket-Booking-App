import { useState } from 'react'
import { formatDateTime, formatPrice, theatreDate } from '../../lib/format'
import { datesBetween, theatreTimeToIso } from '../../lib/shows'
import { Field, inputClass, plainClass, primaryClass, Problem, Table } from './parts'
import { useAdminChange, useAdminQuery } from './useAdmin'

const TIME_ZONE = 'Asia/Kolkata'

const ShowForm = () => {
  const movies = useAdminQuery('/movies')
  const today = theatreDate(new Date(), TIME_ZONE)
  const [firstDate, setFirstDate] = useState(today)
  const add = useAdminChange((api, input) => api.post('/admin/shows', input))

  const handleSubmit = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const times = form.get('times').split(',').map((time) => time.trim()).filter(Boolean)
    add.mutate({
      movieId: form.get('movieId'),
      screen: form.get('screen').trim(),
      price: Math.round(Number(form.get('price')) * 100),
      startsAt: datesBetween(form.get('firstDate'), form.get('lastDate')).flatMap((date) =>
        times.map((time) => theatreTimeToIso(date, time, TIME_ZONE)),
      ),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="mb-4 text-lg font-semibold">Add shows</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Movie">
          <select name="movieId" required className={inputClass}>
            {movies.data?.movies.filter((movie) => movie.isActive).map((movie) => (
              <option key={movie.id} value={movie.id}>{movie.title}</option>
            ))}
          </select>
        </Field>
        <Field label="Screen"><input name="screen" required maxLength="40" defaultValue="Screen 1" className={inputClass} /></Field>
        <Field label="Price of a seat in rupees">
          <input name="price" type="number" min="1" max="100000" step="0.01" required defaultValue="250" className={inputClass} />
        </Field>
        <Field label="First date">
          <input name="firstDate" type="date" required min={today} value={firstDate} onChange={(event) => setFirstDate(event.target.value)} className={inputClass} />
        </Field>
        <Field label="Last date">
          <input key={firstDate} name="lastDate" type="date" required min={firstDate} defaultValue={firstDate} className={inputClass} />
        </Field>
        <Field label="Start times" hint="24-hour theatre time, for example 10:00, 18:30">
          <input name="times" required pattern="\s*([01]\d|2[0-3]):[0-5]\d(\s*,\s*([01]\d|2[0-3]):[0-5]\d)*\s*" defaultValue="18:30" className={inputClass} />
        </Field>
      </div>
      <button type="submit" disabled={add.isPending} className={`mt-4 ${primaryClass}`}>{add.isPending ? 'Adding…' : 'Add shows'}</button>
      {add.data && (
        <div role="status" className="mt-3 text-sm">
          <p>Added {add.data.shows.length} shows.</p>
          {add.data.skipped.map((item) => (
            <p key={item.startsAt} className="text-amber-300">Skipped {formatDateTime(item.startsAt, TIME_ZONE)}: {item.reason}</p>
          ))}
        </div>
      )}
      <Problem error={add.error} />
    </form>
  )
}

const PriceCell = ({ show }) => {
  const [isEditing, setIsEditing] = useState(false)
  const save = useAdminChange((api, price) => api.patch(`/admin/shows/${show.id}`, { price }), {
    onSuccess: () => setIsEditing(false),
  })
  if (!isEditing) {
    return (
      <button type="button" onClick={() => setIsEditing(true)} aria-label={`Change price, now ${formatPrice(show.price)}`} className={plainClass}>
        {formatPrice(show.price)}
      </button>
    )
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(Math.round(Number(new FormData(event.currentTarget).get('price')) * 100))
      }}
      className="flex items-center gap-2"
    >
      <input name="price" type="number" min="1" max="100000" step="0.01" required autoFocus defaultValue={show.price / 100} aria-label="New price in rupees" className={`${inputClass} w-24!`} />
      <button type="submit" disabled={save.isPending} className={plainClass}>Save</button>
      <Problem error={save.error} />
    </form>
  )
}

const CancelCell = ({ show }) => {
  const [isAsking, setIsAsking] = useState(false)
  const cancel = useAdminChange((api) => api.post(`/admin/shows/${show.id}/cancel`))
  if (show.status === 'cancelled') return 'Cancelled'
  if (!isAsking) return <button type="button" onClick={() => setIsAsking(true)} className={plainClass}>Cancel show</button>
  return (
    <span className="flex flex-wrap items-center gap-3">
      Refund every booking?
      <button type="button" onClick={() => cancel.mutate()} disabled={cancel.isPending} className={plainClass}>Yes, cancel show</button>
      <button type="button" onClick={() => setIsAsking(false)} disabled={cancel.isPending} className={plainClass}>Keep it</button>
      <Problem error={cancel.error} />
    </span>
  )
}

const COLUMNS = [
  { label: 'When', render: (show) => formatDateTime(show.startsAt, show.timeZone) },
  { label: 'Movie', render: (show) => show.movieTitle },
  { label: 'Screen', render: (show) => show.screen },
  { label: 'Price', render: (show) => <PriceCell show={show} /> },
  { label: 'Status', render: (show) => <CancelCell show={show} /> },
]

const ShowsPanel = () => {
  const query = useAdminQuery('/shows')
  return (
    <>
      <ShowForm />
      <Table query={query} rows={query.data?.shows} columns={COLUMNS} empty="No upcoming shows. Add some above." />
    </>
  )
}

export default ShowsPanel
