import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Area from '../models/Area.js'
import Category from '../models/Category.js'
import { getRequestNumber } from '../models/Counter.js'
import PickupRequest from '../models/PickupRequest.js'
import { checkRequest } from '../utils/checkRequest.js'
import { notifyAdmins, notifyOperator } from '../utils/notify.js'

const router = express.Router()

const roundMoney = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100

router.use(verifyToken, verifyRole('customer'))

router.post('/', async (req, res) => {
  const body = req.body || {}
  const message = checkRequest(body)
  if (message) return res.status(400).send({ message })

  const { items, address, areaId, preferredDate, preferredSlot, instructions } = body
  const ids = items.map((item) => item.category)

  if (![...ids, areaId].every((id) => mongoose.isValidObjectId(id))) {
    return res.status(400).send({ message: 'Choose a valid category and service area' })
  }

  const [categories, area] = await Promise.all([
    Category.find({ _id: { $in: ids }, isActive: true }),
    Area.findOne({ _id: areaId, isActive: true }),
  ])

  if (categories.length !== items.length) {
    return res.status(400).send({ message: 'One of these categories is no longer available' })
  }
  if (!area) {
    return res.status(400).send({ message: 'We don’t collect from this area right now' })
  }

  const requestItems = items.map((item) => {
    const category = categories.find((c) => c.id === String(item.category))
    return {
      category: category._id,
      name: category.name,
      pricePerKg: category.pricePerKg,
      estimatedWeight: Number(item.estimatedWeight),
      description: String(item.description || '').trim(),
      image: item.image || null,
    }
  })

  const estimatedFee = requestItems.reduce(
    (total, item) => total + roundMoney(item.estimatedWeight * item.pricePerKg),
    0
  )

  const { _id, name, email, phone } = req.user
  const request = await PickupRequest.create({
    requestNumber: await getRequestNumber(),
    customer: { id: _id, name, email, phone },
    items: requestItems,
    address: String(address),
    area: { id: area._id, name: area.name, city: area.city },
    preferredDate,
    preferredSlot,
    instructions: String(instructions || ''),
    estimatedFee: roundMoney(estimatedFee),
    history: [{ status: 'REQUESTED' }],
  })

  await notifyAdmins(
    request,
    'REQUESTED',
    'New collection request',
    `${request.requestNumber} from ${name}, ${area.name}.`
  )
  res.status(201).send(request)
})

router.get('/', async (req, res) => {
  const requests = await PickupRequest.find({ 'customer.id': req.user._id }).sort({
    createdAt: -1,
  })
  res.send(requests)
})

router.get('/:id', async (req, res) => {
  const { id } = req.params
  const request =
    mongoose.isValidObjectId(id) &&
    (await PickupRequest.findOne({ _id: id, 'customer.id': req.user._id }).populate(
      'operator',
      'name phone'
    ))

  if (!request) return res.status(404).send({ message: 'Request not found' })
  res.send(request)
})

router.patch('/:id/cancel', async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).send({ message: 'Request not found' })
  }

  const owner = { _id: id, 'customer.id': req.user._id }
  const request = await PickupRequest.findOneAndUpdate(
    { ...owner, status: { $in: ['REQUESTED', 'APPROVED', 'SCHEDULED'] } },
    { $set: { status: 'CANCELLED' }, $push: { history: { status: 'CANCELLED' } } },
    { returnDocument: 'after' }
  )

  if (!request) {
    const exists = await PickupRequest.exists(owner)
    return exists
      ? res.status(400).send({ message: 'This request can’t be cancelled anymore' })
      : res.status(404).send({ message: 'Request not found' })
  }

  const { requestNumber, customer } = request
  await notifyOperator(
    request,
    'CANCELLED',
    'Request cancelled',
    `The customer cancelled ${requestNumber}. No pickup is needed.`
  )
  await notifyAdmins(
    request,
    'CANCELLED',
    'Request cancelled',
    `${customer.name} cancelled ${requestNumber}.`
  )
  res.send(request)
})

export default router
