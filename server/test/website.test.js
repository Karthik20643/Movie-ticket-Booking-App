import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import pino from 'pino'
import request from 'supertest'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { loadConfig } from '../src/config.js'
import { demoAuth } from '../src/middleware/auth.js'
import { demoPayments } from '../src/payments/demo.js'

// The server also delivers the built website. This stands in for the build.
const script = 'console.log("Quick Show");\n'.repeat(500)
let folder
let app

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'quick-show-'))
  await mkdir(path.join(folder, 'assets'))
  await writeFile(path.join(folder, 'assets', 'index-abc.js'), script)
  await writeFile(path.join(folder, 'index.html'), '<!doctype html><title>Quick Show</title>')
  app = createApp({
    config: loadConfig({ NODE_ENV: 'test', DEMO_MODE: 'true', MONGODB_URI: 'unused', CLIENT_DIST: folder }),
    auth: demoAuth(),
    payments: demoPayments(),
    logger: pino({ level: 'silent' }),
  })
})
afterAll(() => rm(folder, { recursive: true }))

it('compresses the website files for browsers that support it', async () => {
  const res = await request(app).get('/assets/index-abc.js').set('Accept-Encoding', 'gzip').expect(200)
  expect(res.headers).toMatchObject({ 'content-encoding': 'gzip', vary: expect.stringContaining('Accept-Encoding') })
  expect(res.headers['cache-control']).toContain('immutable')
  expect(res.text).toBe(script) // unpacked by the test client

  const plain = await request(app).get('/assets/index-abc.js').set('Accept-Encoding', 'identity').expect(200)
  expect(plain.headers['content-encoding']).toBeUndefined()
  expect(plain.text).toBe(script)
})

it('answers page addresses with the website, and missing files with 404', async () => {
  const res = await request(app).get('/mybookings').expect(200)
  expect(res.text).toContain('<title>Quick Show</title>')
  expect(res.headers['cache-control']).toBe('no-cache')
  await request(app).get('/assets/old-file.js').expect(404)
})
