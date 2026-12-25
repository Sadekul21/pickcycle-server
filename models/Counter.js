import mongoose from 'mongoose'

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  value: { type: Number, default: 0 },
})

const Counter = mongoose.model('Counter', counterSchema)

export const getRequestNumber = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'pickupRequest' },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after' }
  )
  return `PC-${String(counter.value).padStart(4, '0')}`
}
