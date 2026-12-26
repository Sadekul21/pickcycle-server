import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

const notificationSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    request: { type: ObjectId, ref: 'PickupRequest', default: null },
    type: {
      type: String,
      enum: [
        'REQUESTED',
        'APPROVED',
        'ASSIGNED',
        'REJECTED',
        'CANCELLED',
        'SCHEDULED',
        'COLLECTED',
        'AWAITING_PAYMENT',
        'PAID',
        'COMPLETED',
      ],
      required: true,
    },
    title: { type: String, required: true },
    text: { type: String, required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
)

notificationSchema.index({ user: 1, createdAt: -1 })

export default mongoose.model('Notification', notificationSchema)
