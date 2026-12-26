import mongoose from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

export const timeSlots = ['9 am to 12 pm', '12 pm to 3 pm', '3 pm to 6 pm']

const requestStatuses = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'COLLECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'COMPLETED',
  'CANCELLED',
]

const paymentStatuses = ['UNPAID', 'PENDING', 'PAID', 'FAILED']

const itemSchema = new mongoose.Schema(
  {
    category: { type: ObjectId, ref: 'Category', required: true },
    name: { type: String, required: true },
    pricePerKg: { type: Number, required: true },
    estimatedWeight: { type: Number, required: true },
    description: { type: String, default: '' },
    image: { type: String, default: null },
    actualWeight: { type: Number, default: null },
    recyclableWeight: { type: Number, default: null },
    nonRecyclableWeight: { type: Number, default: null },
    recyclingCenterId: { type: ObjectId, ref: 'RecyclingCenter', default: null },
    recyclingCenter: { type: String, default: '' },
    processingNotes: { type: String, default: '' },
    processingStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSED'],
      default: 'PENDING',
    },
  },
  { _id: false }
)

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: requestStatuses, required: true },
    date: { type: Date, default: Date.now },
  },
  { _id: false }
)

const pickupRequestSchema = new mongoose.Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customer: {
      id: { type: ObjectId, ref: 'User', required: true, index: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, default: '' },
    },
    items: { type: [itemSchema], required: true },
    address: { type: String, required: true, trim: true },
    area: {
      id: { type: ObjectId, ref: 'Area', required: true },
      name: { type: String, required: true },
      city: { type: String, required: true },
    },
    preferredDate: { type: String, required: true },
    preferredSlot: { type: String, enum: timeSlots, required: true },
    instructions: { type: String, default: '', trim: true },
    estimatedFee: { type: Number, required: true },
    finalFee: { type: Number, default: null },
    status: { type: String, enum: requestStatuses, default: 'REQUESTED' },
    paymentStatus: { type: String, enum: paymentStatuses, default: 'UNPAID' },
    operator: { type: ObjectId, ref: 'User', default: null },
    scheduledDate: { type: String, default: '' },
    scheduledSlot: { type: String, default: '' },
    collectedAt: { type: Date, default: null },
    collectionNote: { type: String, default: '' },
    collectionImage: { type: String, default: null },
    processedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
)

export default mongoose.model('PickupRequest', pickupRequestSchema)
