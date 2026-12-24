import mongoose from 'mongoose'
import './models/index.js'

export async function connectDatabase(uri) {
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
  // Bookings rely on the unique indexes, so the server must not start without them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.createCollection().then(() => model.init())))
}

export const disconnectDatabase = () => mongoose.disconnect()

export async function databaseIsUp() {
  if (mongoose.connection.readyState !== 1) return false
  try {
    await mongoose.connection.db.admin().ping()
    return true
  } catch {
    return false
  }
}
