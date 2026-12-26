import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import PickupRequest, { timeSlots } from '../models/PickupRequest.js'
import { getToday, isValidDate } from '../utils/checkRequest.js'
import { formatDate, formatPrice } from '../utils/format.js'
import { getFinalFee } from '../utils/money.js'
import { notifyCustomer } from '../utils/notify.js'

const router = express.Router()

const maxWeight = 5000

const checkCollection = (request, { items, collectedOn, note, image }) => {
  if (!Array.isArray(items) || items.length !== request.items.length) {
    return 'Enter the weight of every material'
  }

  for (const { category, name } of request.items) {
    const weight = Number(items.find((item) => item?.category === String(category))?.weight)
    if (!(weight > 0 && weight <= maxWeight)) {
      return `Enter the weight of ${name}, up to ${maxWeight} kg`
    }
  }

  const requestedOn = request.createdAt.toLocaleDateString('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
  })
  if (!isValidDate(String(collectedOn))) return 'Choose the collection date'
  if (collectedOn > getToday()) return 'The collection date can’t be in the future'
  if (collectedOn < requestedOn) return 'The collection date is before the request date'

  if (String(note || '').length > 500) return 'Keep the notes under 500 characters'
  if (image && !String(image).startsWith('https://res.cloudinary.com/')) {
    return 'Upload a valid photo'
  }
  return null
}

const updateRequest = async (req, res, statuses, changes) => {
  const request = await PickupRequest.findOneAndUpdate(
    { _id: req.request._id, operator: req.user._id, status: { $in: statuses } },
    changes,
    { returnDocument: 'after' }
  )

  if (!request) {
    res
      .status(400)
      .send({ message: 'This request has changed, refresh the page and try again' })
  }
  return request
}

router.use(verifyToken, verifyRole('operator'))

router.param('id', async (req, res, next, id) => {
  req.request =
    mongoose.isValidObjectId(id) &&
    (await PickupRequest.findOne({ _id: id, operator: req.user._id }))
  if (!req.request) return res.status(404).send({ message: 'Request not found' })
  next()
})

router.get('/', async (req, res) => {
  const requests = await PickupRequest.find({ operator: req.user._id }).sort({
    createdAt: -1,
  })
  res.send(requests)
})

router.get('/:id', (req, res) => {
  res.send(req.request)
})

router.patch('/:id/schedule', async (req, res) => {
  const { date, slot } = req.body || {}
  if (!isValidDate(String(date)) || date < getToday()) {
    return res.status(400).send({ message: 'Choose a date that is today or later' })
  }
  if (!timeSlots.includes(slot)) {
    return res.status(400).send({ message: 'Choose a time slot' })
  }

  const isNew = req.request.status === 'APPROVED'
  const request = await updateRequest(req, res, [isNew ? 'APPROVED' : 'SCHEDULED'], {
    $set: { status: 'SCHEDULED', scheduledDate: date, scheduledSlot: slot },
    ...(isNew && { $push: { history: { status: 'SCHEDULED' } } }),
  })
  if (!request) return

  await notifyCustomer(
    request,
    'SCHEDULED',
    isNew ? 'Pickup scheduled' : 'Pickup time changed',
    `${request.requestNumber} will be collected on ${formatDate(date)}, ${slot}.`
  )
  res.send(request)
})

router.patch('/:id/collect', async (req, res) => {
  const body = req.body || {}
  const message = checkCollection(req.request, body)
  if (message) return res.status(400).send({ message })

  const items = req.request.toObject().items.map((item) => ({
    ...item,
    actualWeight: Number(
      body.items.find(({ category }) => category === String(item.category)).weight
    ),
  }))

  const request = await updateRequest(req, res, ['SCHEDULED'], {
    $set: {
      status: 'COLLECTED',
      items,
      collectedAt: new Date(`${body.collectedOn}T00:00:00+08:00`),
      collectionNote: String(body.note || '').trim(),
      collectionImage: body.image || null,
    },
    $push: { history: { status: 'COLLECTED' } },
  })
  if (!request) return

  await notifyCustomer(
    request,
    'COLLECTED',
    'Waste collected',
    `We collected and weighed the waste for ${request.requestNumber}.`
  )
  res.send(request)
})

router.patch('/:id/confirm-fee', async (req, res) => {
  const request = await updateRequest(req, res, ['COLLECTED'], {
    $set: { status: 'AWAITING_PAYMENT', finalFee: getFinalFee(req.request.items) },
    $push: { history: { status: 'AWAITING_PAYMENT' } },
  })
  if (!request) return

  await notifyCustomer(
    request,
    'AWAITING_PAYMENT',
    'Your final fee is ready',
    `The final fee for ${request.requestNumber} is ${formatPrice(request.finalFee)}.`
  )
  res.send(request)
})

export default router
