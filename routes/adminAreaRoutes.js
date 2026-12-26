import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Area from '../models/Area.js'
import PickupRequest from '../models/PickupRequest.js'

const router = express.Router()

const readArea = (body = {}) => ({
  name: String(body.name || '').trim(),
  city: String(body.city || '').trim(),
  description: String(body.description || '').trim(),
  isActive: body.isActive !== false,
})

const checkArea = async (data, current) => {
  if (!data.name) return 'Area name is required'
  if (data.name.length > 60) return 'Keep the name under 60 characters'
  if (!data.city) return 'City or district is required'
  if (data.city.length > 60) return 'Keep the city under 60 characters'
  if (!data.description) return 'Description is required'
  if (data.description.length > 200) return 'Keep the description under 200 characters'

  const areas = await Area.find({ _id: { $ne: current?._id } })
  const sameName = areas.some((area) => area.name.toLowerCase() === data.name.toLowerCase())
  return sameName ? 'An area with this name already exists' : null
}

router.use(verifyToken, verifyRole('admin'))

router.param('id', async (req, res, next, id) => {
  req.area = mongoose.isValidObjectId(id) && (await Area.findById(id))
  if (!req.area) return res.status(404).send({ message: 'Area not found' })
  next()
})

const countRequests = (area) => PickupRequest.countDocuments({ 'area.id': area._id })

router.get('/', async (req, res) => {
  const areas = await Area.find().sort({ name: 1 })
  const counts = await Promise.all(areas.map(countRequests))

  res.send(
    areas.map((area, index) => ({ ...area.toObject(), requestCount: counts[index] }))
  )
})

router.post('/', async (req, res) => {
  const data = readArea(req.body)
  const message = await checkArea(data)
  if (message) return res.status(400).send({ message })

  const area = await Area.create(data)
  res.status(201).send(area)
})

router.put('/:id', async (req, res) => {
  const data = readArea(req.body)
  const message = await checkArea(data, req.area)
  if (message) return res.status(400).send({ message })

  req.area.set(data)
  await req.area.save()
  res.send(req.area)
})

router.patch('/:id/status', async (req, res) => {
  req.area.isActive = req.body?.isActive === true
  await req.area.save()
  res.send(req.area)
})

router.delete('/:id', async (req, res) => {
  if (await countRequests(req.area)) {
    return res
      .status(400)
      .send({ message: 'This area is used in requests, deactivate it instead' })
  }

  await req.area.deleteOne()
  res.send({ message: 'Area deleted' })
})

export default router
