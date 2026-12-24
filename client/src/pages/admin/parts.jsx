export const inputClass = 'w-full rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-white'
export const primaryClass =
  'cursor-pointer rounded-lg bg-primary-button px-4 py-2 text-sm font-medium text-white hover:bg-primary-button-hover disabled:cursor-not-allowed disabled:bg-zinc-700'
export const plainClass = 'cursor-pointer text-sm underline underline-offset-4 disabled:opacity-50'

export const Field = ({ label, hint, className = '', children }) => (
  <label className={`block text-sm ${className}`}>
    <span className="mb-1 block text-gray-300">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-gray-400">{hint}</span>}
  </label>
)

export const Problem = ({ error }) => {
  if (!error) return null
  const fields = Array.isArray(error.details) ? error.details : []
  return (
    <div role="alert" className="mt-3 text-sm text-amber-300">
      <p>{error.message}</p>
      {fields.map((item) => (
        <p key={`${item.field}${item.message}`}>{item.field}: {item.message}</p>
      ))}
    </div>
  )
}

// Waits for a query, then draws a table from its rows.
export const Table = ({ query, rows, columns, empty }) => {
  if (query.error && !query.data) return <Problem error={query.error} />
  if (!query.data) return <p role="status">Loading…</p>
  if (rows.length === 0) return <p className="text-gray-300">{empty}</p>
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10" tabIndex={0} role="group" aria-label="Table">
      <table className="w-full text-left text-sm">
        <thead className="bg-white/5">
          <tr>{columns.map(({ label }) => <th key={label} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-white/10">
              {columns.map(({ label, render }) => <td key={label} className="px-4 py-3">{render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
