import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import PickupRequest from '../models/PickupRequest.js'
import RecyclingCenter from '../models/RecyclingCenter.js'
import { notifyAdmins, notifyCustomer } from '../utils/notify.js'

const router = express.Router()

const round = (weight) => Math.round(weight * 100) / 100

const readWeight = (value) =>
  value === '' || value === null || value === undefined ? NaN : round(Number(value))

router.use(verifyToken, verifyRole('operator'))

router.param('id', async (req, res, next, id) => {
  req.request =
    mongoose.isValidObjectId(id) &&
    (await PickupRequest.findOne({ _id: id, operator: req.user._id }))

  if (!req.request) return res.status(404).send({ message: 'Request not found' })
  if (req.request.status !== 'PAID') {
    return res.status(400).send({ message: 'You can only sort a request that has been paid' })
  }
  next()
})

router.get('/centers', async (req, res) => {
  const centers = await RecyclingCenter.find({ isActive: true })
    .sort({ name: 1 })
    .populate('materials', 'name')
  res.send(centers)
})

router.patch('/:id/items/:categoryId', async (req, res) => {
  const { request } = req
  const { recyclableWeight, nonRecyclableWeight, centerId, notes } = req.body || {}

  const item = request.items.find(({ category }) => category.equals(req.params.categoryId))
  if (!item) return res.status(404).send({ message: 'Material not found' })

  const recyclable = readWeight(recyclableWeight)
  const nonRecyclable = readWeight(nonRecyclableWeight)
  if (!(recyclable >= 0 && nonRecyclable >= 0)) {
    return res.status(400).send({ message: 'Enter both weights, 0 or more' })
  }
  if (round(recyclable + nonRecyclable) !== round(item.actualWeight)) {
    return res
      .status(400)
      .send({ message: `The two weights must add up to ${round(item.actualWeight)} kg` })
  }

  let center = null
  if (centerId) {
    center =
      mongoose.isValidObjectId(centerId) &&
      (await RecyclingCenter.findOne({ _id: centerId, isActive: true }))
    if (!center) return res.status(400).send({ message: 'Choose an active recycling center' })
  }

  const noteText = String(notes || '').trim()
  if (noteText.length > 300) {
    return res.status(400).send({ message: 'Keep the notes under 300 characters' })
  }

  item.set({
    recyclableWeight: recyclable,
    nonRecyclableWeight: nonRecyclable,
    recyclingCenterId: center?._id || null,
    recyclingCenter: center?.name || '',
    processingNotes: noteText,
    processingStatus: 'PROCESSED',
  })
  if (request.items.every(({ processingStatus }) => processingStatus === 'PROCESSED')) {
    request.processedAt = new Date()
  }

  await request.save()
  res.send(request)
})

router.patch('/:id/complete', async (req, res) => {
  const isSorted = req.request.items.every(
    ({ processingStatus }) => processingStatus === 'PROCESSED'
  )
  if (!isSorted) return res.status(400).send({ message: 'Save every material first' })

  const request = await PickupRequest.findOneAndUpdate(
    { _id: req.request._id, operator: req.user._id, status: 'PAID' },
    { $set: { status: 'COMPLETED' }, $push: { history: { status: 'COMPLETED' } } },
    { returnDocument: 'after' }
  )
  if (!request) {
    return res.status(400).send({ message: 'This request has already been completed' })
  }

  const { requestNumber } = request
  await notifyCustomer(
    request,
    'COMPLETED',
    'Recycling completed',
    `The recycling results for ${requestNumber} are ready.`
  )
  await notifyAdmins(
    request,
    'COMPLETED',
    'Recycling completed',
    `${requestNumber} is sorted and completed.`
  )
  res.send(request)
})

export default router
