import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Pictures, fonts and videos from other sites are not needed, and would make the tests depend on them.
test.beforeEach(async ({ context, page, baseURL }) => {
  await context.route((url) => url.origin !== new URL(baseURL).origin, (route) => route.abort())
  page.on('pageerror', (error) => {
    throw error
  })
})

const signInAs = (page, name) => page.addInitScript((value) => localStorage.setItem('quickshow.demoUser', value), name)

async function chooseSeats(page, { movie, day = 2, count = 2 }) {
  await page.goto('/movies')
  await page.getByRole('link', { name: `Buy ticket for ${movie}` }).click()
  const dates = page.getByRole('group', { name: 'Show dates' }).getByRole('button')
  await dates.nth(day).click()
  await expect(dates.nth(day)).toHaveAttribute('aria-pressed', 'true')
  // The full date is written out under the buttons, before the list of times.
  const chosen = page.getByText(/\d{4}: /)
  await expect(chosen).toContainText(`, ${(await dates.nth(day).innerText()).match(/\d+/)[0]} `)
  const date = (await chosen.innerText()).split(':')[0]
  await page.getByRole('link', { name: 'Book Now' }).click()
  await expect(page.getByRole('heading', { name: 'Select your seats' })).toBeVisible()
  await expect(page.getByText(date)).toBeVisible()
  await page.getByRole('button', { name: /06:30 PM/ }).click()
  const seats = []
  for (let i = 0; i < count; i += 1) {
    const free = page.locator('button[aria-label^="Seat "][aria-pressed="false"]:not([disabled])').first()
    seats.push((await free.getAttribute('aria-label')).replace('Seat ', ''))
    await free.click()
  }
  return { date, seats }
}

test('a visitor signs in, books, pays, sees the ticket and cancels it', async ({ page }) => {
  const { date, seats } = await chooseSeats(page, { movie: 'Until Dawn' })
  await expect(page.getByText('Total ₹500')).toBeVisible()
  await page.getByRole('button', { name: 'Sign in to proceed' }).click()
  await page.getByRole('button', { name: 'Proceed' }).click()

  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeVisible()
  await expect(page.getByText(`${date}, 06:30 PM`)).toBeVisible()
  await expect(page.getByText(seats.join(', '), { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Pay ₹500' }).click()
  await expect(page.getByRole('heading', { name: 'Your booking is confirmed' })).toBeVisible()
  await expect(page.getByText(/^QS-[A-Z2-9]{8}$/)).toBeVisible()

  await page.getByRole('link', { name: 'See all my bookings' }).click()
  const row = page.getByRole('listitem').filter({ hasText: 'Until Dawn' }).filter({ hasText: 'Confirmed' })
  await row.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('button', { name: 'Yes, cancel' }).click()
  await expect(page.getByText(/Refund in progress|Refunded/).first()).toBeVisible()
})

test('two people cannot hold the same seat', async ({ browser, baseURL }) => {
  const people = await Promise.all(
    ['customer', 'admin'].map(async (name) => {
      const page = await (await browser.newContext({ baseURL })).newPage()
      await signInAs(page, name)
      return page
    }),
  )
  const choices = []
  for (const page of people) choices.push(await chooseSeats(page, { movie: 'Havoc', count: 1 }))
  expect(choices[0].seats).toEqual(choices[1].seats)
  await Promise.all(people.map((page) => page.getByRole('button', { name: 'Proceed' }).click()))
  const outcomes = await Promise.all(
    people.map(async (page) => {
      const won = page.getByRole('heading', { name: 'Review and pay' })
      const lost = page.getByText('Someone else has just taken a seat you chose')
      await expect(won.or(lost)).toBeVisible()
      return won.isVisible()
    }),
  )
  expect(outcomes.filter(Boolean)).toHaveLength(1)
  const winner = people[outcomes.indexOf(true)]
  await winner.getByRole('button', { name: 'Give up these seats' }).click()
  await expect(winner).toHaveURL(/\/movies$/)
  await Promise.all(people.map((page) => page.context().close()))
})

test('search and favourites work, and favourites follow the visitor into their account', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Search movies' }).click()
  const search = page.getByRole('searchbox')
  await expect(search).toBeFocused()
  await search.fill('horror')
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Favourite Until Dawn' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Favourite Until Dawn' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Login' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('quickshow.favourites'))).toBe('[]')
  await page.goto('/favourites')
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Favourite Until Dawn' }).click()
  await expect(page.getByRole('heading', { name: 'No favourites yet' })).toBeVisible()
})

test('an administrator adds a movie and shows, then cancels a show', async ({ page }, { project }) => {
  const title = `Test film ${project.name}`
  await signInAs(page, 'admin')
  await page.goto('/admin/movies')
  await page.getByRole('button', { name: 'Add a movie' }).click()
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Runtime in minutes').fill('95')
  await page.getByRole('button', { name: 'Save movie' }).click()
  await expect(page.getByRole('cell', { name: title, exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Shows', exact: true }).click()
  await page.getByRole('combobox', { name: 'Movie' }).selectOption({ label: title })
  await page.getByLabel('Screen').fill(`Screen ${project.name}`)
  const tomorrow = new Date(Date.now() + 36 * 60 * 60_000).toISOString().slice(0, 10)
  await page.getByLabel('First date').fill(tomorrow)
  await page.getByLabel('Start times').fill('10:00, 10:30, 18:30')
  await page.getByRole('button', { name: 'Add shows' }).click()
  await expect(page.getByText('Added 2 shows.')).toBeVisible()
  await expect(page.getByText(/^Skipped .*10:30 AM/)).toBeVisible()

  const row = page.getByRole('row').filter({ hasText: title }).first()
  await row.getByRole('button', { name: /Change price/ }).click()
  await row.getByLabel('New price in rupees').fill('300')
  await row.getByRole('button', { name: 'Save' }).click()
  await expect(row.getByRole('button', { name: /₹300/ })).toBeVisible()
  await row.getByRole('button', { name: 'Cancel show' }).click()
  await row.getByRole('button', { name: 'Yes, cancel show' }).click()
  await expect(row.getByText('Cancelled')).toBeVisible()

  await page.getByRole('link', { name: 'Activity' }).click()
  await expect(page.getByText('Cancelled a show').first()).toBeVisible()
})

test('customers cannot open the admin pages', async ({ page }) => {
  await signInAs(page, 'customer')
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Administrators only' })).toBeVisible()
})

test('every page survives a refresh, fits the screen and passes the accessibility check', async ({ page }) => {
  test.setTimeout(90_000)
  await signInAs(page, 'admin')
  await page.goto('/movies')
  const details = await page.getByRole('link', { name: 'Buy ticket for Lilo & Stitch' }).getAttribute('href')
  await page.goto(details)
  const seats = await page.getByRole('link', { name: 'Book Now' }).getAttribute('href')
  const pages = [
    '/', '/movies', details, seats, '/favourites', '/mybookings', '/privacy', '/terms', '/refunds', '/no-such-page',
    '/moviedetails/unknown', '/bookings/unknown',
    '/admin', '/admin/movies', '/admin/shows', '/admin/bookings', '/admin/activity',
  ]
  for (const address of pages) {
    await page.goto(address)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.getByText(/^Loading/)).toHaveCount(0)
    const extraWidth = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(extraWidth, `${address} is wider than the screen`).toBeLessThanOrEqual(0)
    const { violations } = await new AxeBuilder({ page }).analyze()
    const summary = violations.map((item) => `${item.id}: ${item.nodes[0].html.slice(0, 160)}`)
    expect.soft(summary, address).toEqual([])
  }
})

test('the phone menu opens, closes and moves between pages', async ({ page }, { project }) => {
  test.skip(project.name !== 'phone')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Movies', exact: true }).click()
  await expect(page).toHaveURL(/\/movies$/)
})
