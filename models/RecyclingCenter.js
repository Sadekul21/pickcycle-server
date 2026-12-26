import mongoose from 'mongoose'

const recyclingCenterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    address: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
    materials: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
)

export default mongoose.model('RecyclingCenter', recyclingCenterSchema)
