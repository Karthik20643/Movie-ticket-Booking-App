import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { AuthContext } from '../auth/auth'
import Navbar from './Navbar'

function open() {
  render(
    <AuthContext.Provider value={{ isLoaded: true, user: { imageUrl: 'face.png' }, isAdmin: false }}>
      <MemoryRouter>
        <Navbar />
        <input aria-label="Elsewhere" />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}
const pressEscape = () => fireEvent.keyDown(document.activeElement, { key: 'Escape' })

it('returns focus to the profile button when Escape closes its menu', () => {
  open()
  const button = screen.getByRole('button', { name: 'Profile menu' })
  fireEvent.click(button)
  screen.getByRole('button', { name: 'Sign out' }).focus()
  pressEscape()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  expect(document.activeElement).toBe(button)
})

it('returns focus to the phone menu button when Escape closes its menu', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  // The second Movies link is the one in the phone menu.
  screen.getAllByRole('link', { name: 'Movies' })[1].focus()
  pressEscape()
  expect(screen.getAllByRole('link', { name: 'Movies' })).toHaveLength(1)
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open menu' }))
})

it('leaves focus alone when it is outside the menu', () => {
  open()
  fireEvent.click(screen.getByRole('button', { name: 'Profile menu' }))
  const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' })
  elsewhere.focus()
  pressEscape()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  expect(document.activeElement).toBe(elsewhere)
})
