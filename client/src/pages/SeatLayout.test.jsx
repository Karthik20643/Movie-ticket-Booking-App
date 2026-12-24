import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth'
import SeatLayout from './SeatLayout'

const layout = [{ label: 'A', sections: [2, 10] }]
const show = (id, startsAt) => ({ id, startsAt, timeZone: 'Asia/Kolkata', screen: 'Screen 1', price: 25_000, currency: 'INR', layout })
const shows = [show('s1', '2030-01-01T04:30:00Z'), show('s2', '2030-01-01T13:00:00Z')]
let taken
let posted
let postReply

beforeEach(() => {
  taken = { s1: ['A1'], s2: [] }
  posted = []
  postReply = { status: 201, body: { booking: { id: 'b1' } } }
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    const reply = (status, data) => new Response(JSON.stringify(data), { status })
    if (method === 'POST') {
      posted.push(JSON.parse(body))
      return reply(postReply.status, postReply.body)
    }
    if (url.endsWith('/movies/m1')) return reply(200, { movie: { id: 'm1', title: 'Until Dawn' } })
    if (url.endsWith('/movies/m1/shows')) return reply(200, { shows })
    const seats = /shows\/(\w+)\/seats/.exec(url)
    return reply(200, { takenSeats: taken[seats[1]] })
  })
})
afterEach(() => vi.unstubAllGlobals())

function open({ user = { id: 'u1' }, signIn = vi.fn(), date = '2030-01-01' } = {}) {
  render(
    <AuthContext.Provider value={{ isLoaded: true, user, signIn, getToken: async () => 'token' }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[`/movies/m1/${date}`]}>
          <Routes>
            <Route path="/movies/:id/:date" element={<SeatLayout />} />
            <Route path="/bookings/:id" element={<p>Booking page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  return { signIn }
}
const seat = (name) => screen.getByRole('button', { name: `Seat ${name}` })
const time = (name) => screen.findByRole('button', { name })

it('needs a time first, blocks taken seats and shows the total', async () => {
  open()
  await time(/10:00 AM/)
  expect(seat('A2')).toBeDisabled()
  await userEvent.click(await time(/10:00 AM/))
  await waitFor(() => expect(seat('A2')).toBeEnabled())
  expect(screen.getByRole('button', { name: 'Seat A1, taken' })).toBeDisabled()
  await userEvent.click(seat('A2'))
  await userEvent.click(seat('A3'))
  expect(screen.getByText('Total ₹500')).toBeInTheDocument()
  await userEvent.click(seat('A3'))
  expect(screen.getByText('Total ₹250')).toBeInTheDocument()
})

it('clears the seats when the time changes', async () => {
  open()
  await userEvent.click(await time(/10:00 AM/))
  await waitFor(() => expect(seat('A2')).toBeEnabled())
  await userEvent.click(seat('A2'))
  await userEvent.click(await time(/06:30 PM/))
  await waitFor(() => expect(seat('A2')).toBeEnabled())
  expect(seat('A2')).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'Proceed' })).toBeDisabled()
})

it('stops at ten seats', async () => {
  open()
  await userEvent.click(await time(/06:30 PM/))
  await waitFor(() => expect(seat('A1')).toBeEnabled())
  for (let n = 1; n <= 10; n += 1) await userEvent.click(seat(`A${n}`))
  expect(seat('A11')).toBeDisabled()
  expect(seat('A10')).toBeEnabled()
})

it('holds the seats and opens the booking', async () => {
  open()
  await userEvent.click(await time(/06:30 PM/))
  await waitFor(() => expect(seat('A1')).toBeEnabled())
  await userEvent.click(seat('A1'))
  await userEvent.click(screen.getByRole('button', { name: 'Proceed' }))
  expect(await screen.findByText('Booking page')).toBeInTheDocument()
  expect(posted).toEqual([{ showId: 's2', seats: ['A1'] }]) // never a price
})

it('drops a seat that someone else has just taken', async () => {
  open()
  await userEvent.click(await time(/06:30 PM/))
  await waitFor(() => expect(seat('A1')).toBeEnabled())
  await userEvent.click(seat('A1'))
  await userEvent.click(seat('A2'))
  taken.s2 = ['A1']
  postReply = { status: 409, body: { error: { code: 'seats_taken', message: 'Someone else has just taken a seat.' } } }
  await userEvent.click(screen.getByRole('button', { name: 'Proceed' }))
  expect(await screen.findByText('Someone else has just taken a seat.')).toBeInTheDocument()
  expect(await screen.findByText('Total ₹250')).toBeInTheDocument()
})

it('asks signed-out visitors to sign in, and keeps their seats', async () => {
  const { signIn } = open({ user: null })
  await userEvent.click(await time(/06:30 PM/))
  await waitFor(() => expect(seat('A1')).toBeEnabled())
  await userEvent.click(seat('A1'))
  await userEvent.click(screen.getByRole('button', { name: 'Sign in to proceed' }))
  expect(signIn).toHaveBeenCalledOnce()
  expect(posted).toEqual([])
  expect(screen.getByText('Total ₹250')).toBeInTheDocument()
})

it('explains a date without shows', async () => {
  open({ date: '2020-01-01' })
  expect(await screen.findByText('No shows on this date')).toBeInTheDocument()
})
