import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { connectDatabase, disconnectDatabase } from './db.js'
import { Movie, Show } from './models/index.js'

const DAY = 24 * 60 * 60_000
const DAYS = 7
const PRICE = 25_000 // ₹250
// 10:00, 14:00, 18:30 and 21:45 in India, which is 5 h 30 min ahead of UTC all year
const START_MINUTES_UTC = [270, 510, 780, 975]

// Adds the sample movies and a week of shows. Running it again only fills in what is missing.
export async function seed(now = new Date()) {
  const movies = JSON.parse(await readFile(new URL('./data/movies.json', import.meta.url), 'utf8'))
  await Movie.bulkWrite(
    movies.map((movie) => ({
      updateOne: { filter: { externalId: movie.externalId }, update: { $setOnInsert: movie }, upsert: true },
    })),
  )
  const saved = await Movie.find({ externalId: { $in: movies.map((movie) => movie.externalId) } }).sort({ externalId: 1 })

  const midnight = Math.floor(now.getTime() / DAY) * DAY
  const shows = saved.flatMap((movie, index) =>
    Array.from({ length: DAYS }, (_, day) =>
      START_MINUTES_UTC.map((minutes) => ({
        movie: movie._id,
        screen: `Screen ${index + 1}`,
        startsAt: new Date(midnight + day * DAY + minutes * 60_000),
        price: PRICE,
      })),
    ).flat(),
  )
  const future = shows.filter((show) => show.startsAt > now)
  await Show.bulkWrite(
    future.map((show) => ({
      updateOne: {
        filter: { screen: show.screen, startsAt: show.startsAt, status: 'scheduled' },
        update: { $setOnInsert: show },
        upsert: true,
      },
    })),
  )
  return { movies: await Movie.countDocuments(), shows: await Show.countDocuments() }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI first')
  await connectDatabase(process.env.MONGODB_URI)
  console.log('Seeded:', await seed())
  await disconnectDatabase()
}
