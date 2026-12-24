// Runs the whole app with no accounts, keys or database to set up:
// a temporary database, pretend sign-in and pretend payments. Everything is lost when it stops.
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { connectDatabase, disconnectDatabase } from '../src/db.js'
import { seed } from '../src/seed.js'

const server = fileURLToPath(new URL('..', import.meta.url))
const client = path.join(server, '..', 'client')
const port = process.env.PORT ?? '4000'
const url = `http://localhost:${port}`

console.log('Building the website…')
// Kept apart from dist, so a demo build can never be published by mistake.
const build = spawnSync(process.execPath, [path.join(client, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', 'dist-demo', '--logLevel', 'warn'], {
  cwd: client,
  stdio: 'inherit',
  env: { ...process.env, VITE_DEMO_MODE: 'true', VITE_API_URL: '' },
})
if (build.status !== 0) process.exit(build.status ?? 1)

console.log('Starting a temporary database (the first run downloads MongoDB)…')
// The first start can take longer than the usual ten seconds on a slow disk.
const database = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ launchTimeout: 60_000 }] })
const uri = new URL(database.getUri())
uri.pathname = '/quickshow-demo'
await connectDatabase(uri.href)
await seed()
await disconnectDatabase()

const app = spawn(process.execPath, ['src/index.js'], {
  cwd: server,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    DEMO_MODE: 'true',
    MONGODB_URI: uri.href,
    PORT: port,
    CLIENT_URL: url,
    CLIENT_DIST: path.join(client, 'dist-demo'),
    LOG_LEVEL: process.env.LOG_LEVEL ?? 'warn',
  },
})
console.log(`\nQuick Show is starting at ${url}\nPress Ctrl+C to stop.\n`)

let stopping = false
async function stop(code) {
  if (stopping) return
  stopping = true
  app.kill()
  await database.stop()
  process.exit(code)
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
app.on('exit', (code) => stop(code ?? 0))
