import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth'
import MyBookings from './MyBookings'

let booking
let cancelReply

beforeEach(() => {
  booking = {
    id: 'b1',
    reference: 'QS-ABCD2345',
    movieTitle: 'Until Dawn',
    startsAt: new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
    timeZone: 'Asia/Kolkata',
    screen: 'Screen 1',
    seats: ['A1'],
    amount: 25_000,
    currency: 'INR',
    status: 'paid',
  }
  cancelReply = { status: 200, body: {} }
  vi.stubGlobal('fetch', async (url, { method }) => {
    const reply = (status, data) => new Response(JSON.stringify(data), { status })
    if (method === 'POST') {
      if (cancelReply.status === 200) booking = { ...booking, status: 'refund_pending' }
      return reply(cancelReply.status, cancelReply.body)
    }
    return reply(200, { bookings: [booking] })
  })
})
afterEach(() => vi.unstubAllGlobals())

// Opens the page and asks to cancel, using only the keyboard.
async function askToCancel() {
  render(
    <AuthContext.Provider value={{ isLoaded: true, user: { id: 'u1' }, signIn: vi.fn(), getToken: async () => 'token' }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <MyBookings />
        </MemoryRouter>
      </QueryClientProvider>
    </AuthContext.Provider>,
  )
  const cancelButton = await screen.findByRole('button', { name: 'Cancel booking' })
  expect(cancelButton).not.toHaveFocus()
  cancelButton.focus()
  await userEvent.keyboard('{Enter}')
}

it('moves focus to the safe answer, then back when the booking is kept', async () => {
  await askToCancel()
  expect(screen.getByRole('group', { name: 'Cancel and refund ₹250?' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('button', { name: 'Cancel booking' })).toHaveFocus()
})

it('announces the new status and keeps focus on the booking after cancelling', async () => {
  await askToCancel()
  await userEvent.tab({ shift: true })
  expect(screen.getByRole('button', { name: 'Yes, cancel' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Refund in progress'))
  await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument())
  expect(screen.getByRole('link', { name: 'Until Dawn' })).toHaveFocus()
})

it('explains a failed cancellation and lets the customer try again', async () => {
  cancelReply = { status: 409, body: { error: { code: 'too_late', message: 'It is too late to cancel.' } } }
  await askToCancel()
  await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('It is too late to cancel.')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel booking' })).toHaveFocus())
})
