// The sample data links to full-size TMDB files. Ask for a smaller copy instead.
export function tmdbImage(url, size) {
  return url ? url.replace('/t/p/original/', `/t/p/${size}/`) : ''
}

// Shows a local picture when a remote one cannot be loaded.
export function fallbackTo(fallback) {
  return (event) => {
    event.currentTarget.onerror = null
    event.currentTarget.src = fallback
  }
}
