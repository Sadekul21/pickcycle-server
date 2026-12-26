import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Category from '../models/Category.js'
import PickupRequest from '../models/PickupRequest.js'
import RecyclingCenter from '../models/RecyclingCenter.js'

const router = express.Router()

const isValidPhone = (phone) => {
  const digits = phone.replace(/\D/g, '')
  return /^\+?[\d\s-]+$/.test(phone) && digits.length >= 8 && digits.length <= 15
}

const readCenter = (body = {}) => ({
  name: String(body.name || '').trim(),
  address: String(body.address || '').trim(),
  phone: String(body.phone || '').trim(),
  materials: Array.isArray(body.materials) ? [...new Set(body.materials.map(String))] : [],
  isActive: body.isActive !== false,
})

const checkCenter = async (data, current) => {
  if (!data.name) return 'Center name is required'
  if (data.name.length > 80) return 'Keep the name under 80 characters'
  if (!data.address) return 'Address is required'
  if (data.address.length > 200) return 'Keep the address under 200 characters'
  if (data.phone && !isValidPhone(data.phone)) {
    return 'Enter a valid phone number, or leave it empty'
  }

  const validIds = data.materials.every((id) => mongoose.isValidObjectId(id))
  const found = validIds
    ? await Category.countDocuments({ _id: { $in: data.materials } })
    : -1
  if (found !== data.materials.length) return 'Choose valid materials'

  const centers = await RecyclingCenter.find({ _id: { $ne: current?._id } })
  const sameName = centers.some(
    (center) => center.name.toLowerCase() === data.name.toLowerCase()
  )
  return sameName ? 'A center with this name already exists' : null
}

const isUsed = (center) =>
  PickupRequest.exists({ 'items.recyclingCenterId': center._id })

router.use(verifyToken, verifyRole('admin'))

router.param('id', async (req, res, next, id) => {
  req.center = mongoose.isValidObjectId(id) && (await RecyclingCenter.findById(id))
  if (!req.center) return res.status(404).send({ message: 'Recycling center not found' })
  next()
})

router.get('/', async (req, res) => {
  const [centers, requests] = await Promise.all([
    RecyclingCenter.find().sort({ name: 1 }).populate('materials', 'name'),
    PickupRequest.find({ 'items.recyclingCenterId': { $ne: null } }).select('items'),
  ])
  const items = requests.flatMap((request) => request.items)

  res.send(
    centers.map((center) => {
      const records = items.filter((item) => center._id.equals(item.recyclingCenterId))
      return {
        ...center.toObject(),
        recordCount: records.length,
        receivedWeight: records.reduce((sum, item) => sum + item.actualWeight, 0),
        recycledWeight: records.reduce((sum, item) => sum + item.recyclableWeight, 0),
      }
    })
  )
})

router.post('/', async (req, res) => {
  const data = readCenter(req.body)
  const message = await checkCenter(data)
  if (message) return res.status(400).send({ message })

  const center = await RecyclingCenter.create(data)
  res.status(201).send(center)
})

router.put('/:id', async (req, res) => {
  const data = readCenter(req.body)
  const message = await checkCenter(data, req.center)
  if (message) return res.status(400).send({ message })

  req.center.set(data)
  await req.center.save()
  res.send(req.center)
})

router.patch('/:id/status', async (req, res) => {
  req.center.isActive = req.body?.isActive === true
  await req.center.save()
  res.send(req.center)
})

router.delete('/:id', async (req, res) => {
  if (await isUsed(req.center)) {
    return res
      .status(400)
      .send({ message: 'This center is used in recycling records, deactivate it instead' })
  }

  await req.center.deleteOne()
  res.send({ message: 'Recycling center deleted' })
})

export default router
