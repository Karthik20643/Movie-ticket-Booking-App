import { useState } from 'react'
import { formatRuntime } from '../../lib/format'
import { Field, inputClass, plainClass, primaryClass, Problem, Table } from './parts'
import { useAdminChange, useAdminQuery } from './useAdmin'

const TEXT_FIELDS = [
  { name: 'title', label: 'Title', required: true, maxLength: 200 },
  { name: 'tagline', label: 'Tagline', maxLength: 300 },
  { name: 'releaseDate', label: 'Release date', type: 'date' },
  { name: 'language', label: 'Language', maxLength: 20 },
  { name: 'posterUrl', label: 'Poster address', type: 'url', hint: 'Tall picture. Must start with https://' },
  { name: 'backdropUrl', label: 'Wide picture address', type: 'url' },
  { name: 'trailerUrl', label: 'Trailer address', type: 'url' },
]

const MovieForm = ({ movie, onDone }) => {
  const save = useAdminChange(
    (api, input) => (movie ? api.patch(`/admin/movies/${movie.id}`, input) : api.post('/admin/movies', input)),
    { onSuccess: onDone },
  )

  const handleSubmit = (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name) => form.get(name).trim()
    save.mutate({
      ...Object.fromEntries(TEXT_FIELDS.map(({ name }) => [name, text(name)])),
      overview: text('overview'),
      genres: text('genres').split(',').map((genre) => genre.trim()).filter(Boolean),
      runtime: Number(form.get('runtime')),
      rating: Number(form.get('rating')),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="mb-4 text-lg font-semibold">{movie ? `Edit ${movie.title}` : 'Add a movie'}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {TEXT_FIELDS.map(({ name, label, hint, ...input }) => (
          <Field key={name} label={label} hint={hint}>
            <input name={name} defaultValue={movie?.[name] ?? ''} className={inputClass} {...input} />
          </Field>
        ))}
        <Field label="Genres" hint="Separate them with commas">
          <input name="genres" defaultValue={movie?.genres.join(', ') ?? ''} className={inputClass} />
        </Field>
        <Field label="Runtime in minutes">
          <input name="runtime" type="number" min="1" max="600" required defaultValue={movie?.runtime ?? ''} className={inputClass} />
        </Field>
        <Field label="Rating out of 10">
          <input name="rating" type="number" min="0" max="10" step="0.1" required defaultValue={movie?.rating ?? 0} className={inputClass} />
        </Field>
        <Field label="Overview" className="sm:col-span-2">
          <textarea name="overview" rows="4" maxLength="2000" defaultValue={movie?.overview ?? ''} className={inputClass} />
        </Field>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <button type="submit" disabled={save.isPending} className={primaryClass}>{save.isPending ? 'Saving…' : 'Save movie'}</button>
        <button type="button" onClick={onDone} className={plainClass}>Close</button>
      </div>
      <Problem error={save.error} />
    </form>
  )
}

const MoviesPanel = () => {
  const query = useAdminQuery('/movies')
  const [editing, setEditing] = useState(null) // a movie, 'new' or null
  const setActive = useAdminChange((api, { id, isActive }) => api.patch(`/admin/movies/${id}`, { isActive }))

  const columns = [
    { label: 'Title', render: (movie) => movie.title },
    { label: 'Runtime', render: (movie) => formatRuntime(movie.runtime) },
    { label: 'On the website', render: (movie) => (movie.isActive ? 'Yes' : 'Hidden') },
    {
      label: 'Actions',
      render: (movie) => (
        <span className="flex gap-4">
          <button type="button" onClick={() => setEditing(movie)} aria-label={`Edit ${movie.title}`} className={plainClass}>Edit</button>
          <button
            type="button"
            disabled={setActive.isPending}
            onClick={() => setActive.mutate({ id: movie.id, isActive: !movie.isActive })}
            aria-label={`${movie.isActive ? 'Hide' : 'Show'} ${movie.title}`}
            className={plainClass}
          >
            {movie.isActive ? 'Hide' : 'Show'}
          </button>
        </span>
      ),
    },
  ]

  return (
    <>
      {editing ? (
        <MovieForm key={editing.id ?? 'new'} movie={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" onClick={() => setEditing('new')} className={`mb-6 ${primaryClass}`}>Add a movie</button>
      )}
      <Table query={query} rows={query.data?.movies} columns={columns} empty="No movies yet." />
      <Problem error={setActive.error} />
    </>
  )
}

export default MoviesPanel
