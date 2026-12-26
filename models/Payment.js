import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const paymentSchema = new mongoose.Schema(
  {
    request: { type: ObjectId, ref: 'PickupRequest', required: true, index: true },
    requestNumber: { type: String, required: true },
    customer: { type: ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'myr' },
    status: {
      type: String,
      enum: ['UNPAID', 'PENDING', 'PAID', 'FAILED'],
      default: 'PENDING',
    },
    sessionId: { type: String, required: true, unique: true },
    checkoutUrl: { type: String, default: '' },
    transactionId: { type: String, default: '' },
    method: { type: String, default: 'Card' },
    failureReason: { type: String, default: '' },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
)

export default mongoose.model('Payment', paymentSchema)
