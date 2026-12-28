import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth'
import PageTitle from './PageTitle'

beforeEach(() => {
  document.title = 'Quick Show'
  vi.stubGlobal('fetch', async (url) =>
    url.endsWith('/movies/m1')
      ? new Response(JSON.stringify({ movie: { id: 'm1', title: 'Until Dawn' } }), { status: 200 })
      : new Response(JSON.stringify({ error: { message: 'This movie was not found.' } }), { status: 404 }),
  )
})
afterEach(() => vi.unstubAllGlobals())

function open(path) {
  const router = createMemoryRouter([{ path: '*', element: <PageTitle /> }], { initialEntries: [path] })
  render(
    <AuthContext.Provider value={{ getToken: async () => null }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  return router
}

it.each([
  ['/', 'Quick Show'],
  ['/movies', 'Movies | Quick Show'],
  ['/moviedetails/m1', 'Until Dawn | Quick Show'],
  ['/movies/m1/2030-01-01', 'Choose seats for Until Dawn | Quick Show'],
  ['/moviedetails/gone', 'Movie not found | Quick Show'],
  ['/nowhere', 'Page not found | Quick Show'],
])('names %s', async (path, title) => {
  open(path)
  await waitFor(() => expect(document.title).toBe(title))
})

it('changes with the page, and back again', async () => {
  const router = open('/mybookings')
  expect(document.title).toBe('My Bookings | Quick Show')
  await act(() => router.navigate('/'))
  expect(document.title).toBe('Quick Show')
})
