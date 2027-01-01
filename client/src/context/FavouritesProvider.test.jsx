import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth'
import { useFavourites } from './favourites'
import FavouritesProvider from './FavouritesProvider'

const STORAGE_KEY = 'quickshow.favourites'
const inBrowser = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY))
let account
let failures

beforeEach(() => {
  account = []
  failures = {} // movie id -> 'offline' or an HTTP status
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(['m1', 'm2']))
  vi.stubGlobal('fetch', async (url, { method }) => {
    if (method === 'GET') return new Response(JSON.stringify({ movieIds: account }), { status: 200 })
    const id = url.split('/').at(-1)
    if (failures[id] === 'offline') throw new TypeError('Failed to fetch')
    if (failures[id]) return new Response(JSON.stringify({ error: { message: 'No' } }), { status: failures[id] })
    account = [...new Set([...account, id])]
    return new Response(null, { status: 204 })
  })
})
afterEach(() => vi.unstubAllGlobals())

const Status = () => {
  const { isFavourite } = useFavourites()
  return <p>{['m1', 'm2'].filter(isFavourite).join(' ') || 'none'}</p>
}

function signIn() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <AuthContext.Provider value={{ isLoaded: true, user: { id: 'u1' }, getToken: async () => 'token' }}>
      <QueryClientProvider client={queryClient}>
        <FavouritesProvider>
          <Status />
        </FavouritesProvider>
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  return queryClient
}

it('moves favourites from the browser to the account', async () => {
  signIn()
  expect(await screen.findByText('m1 m2')).toBeInTheDocument()
  expect(inBrowser()).toEqual([])
})

it.each(['offline', 429, 500])('keeps a favourite that could not be moved (%s), and tries again later', async (failure) => {
  failures.m2 = failure
  const queryClient = signIn()
  expect(await screen.findByText('m1')).toBeInTheDocument()
  expect(inBrowser()).toEqual(['m2'])

  failures = {}
  await queryClient.invalidateQueries({ queryKey: ['favourites'] })
  expect(await screen.findByText('m1 m2')).toBeInTheDocument()
  await waitFor(() => expect(inBrowser()).toEqual([]))
})

it('forgets a movie that no longer exists', async () => {
  failures.m2 = 404
  signIn()
  expect(await screen.findByText('m1')).toBeInTheDocument()
  expect(inBrowser()).toEqual([])
})
