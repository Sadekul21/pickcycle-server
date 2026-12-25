import mongoose from 'mongoose'

let connection = null

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing in .env')
  }

  if (!connection) {
    connection = mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.DB_NAME || 'pickcycle',
      serverSelectionTimeoutMS: 10000,
    })
  }

  try {
    await connection
  } catch (error) {
    connection = null
    throw error
  }
}
