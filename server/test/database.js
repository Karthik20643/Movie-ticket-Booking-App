import { MongoMemoryReplSet } from 'mongodb-memory-server'

// One temporary replica set for the whole run. Each test file uses its own database in it.
export default async function setup({ provide }) {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  provide('mongoUri', server.getUri())
  return () => server.stop()
}
