import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import PickupRequest from '../models/PickupRequest.js'
import User from '../models/User.js'
import { countOpen, countStatus, getCollectedWeight } from '../utils/requestStats.js'

const router = express.Router()

const isValidPhone = (phone) => {
  const digits = phone.replace(/\D/g, '')
  return /^\+?[\d\s-]+$/.test(phone) && digits.length >= 8 && digits.length <= 15
}

const logOutEverywhere = (user) =>
  mongoose.connection.collection('session').deleteMany({ userId: user._id })

const getOperatorData = (operator, requests) => ({
  _id: operator._id,
  name: operator.name,
  email: operator.email,
  phone: operator.phone,
  image: operator.image,
  isActive: operator.isActive,
  createdAt: operator.createdAt,
  assignedCount: requests.length,
  openCount: countOpen(requests),
  completedCount: countStatus(requests, 'COMPLETED'),
})

router.use(verifyToken, verifyRole('admin'))

router.param('id', async (req, res, next, id) => {
  req.operator =
    mongoose.isValidObjectId(id) && (await User.findOne({ _id: id, role: 'operator' }))
  if (!req.operator) return res.status(404).send({ message: 'Operator not found' })
  next()
})

router.get('/', async (req, res) => {
  const [operators, requests] = await Promise.all([
    User.find({ role: 'operator' }).sort({ name: 1 }),
    PickupRequest.find({ operator: { $ne: null } }).select('operator status'),
  ])

  res.send(
    operators.map((operator) =>
      getOperatorData(
        operator,
        requests.filter((request) => request.operator.equals(operator._id))
      )
    )
  )
})

router.get('/:id', async (req, res) => {
  const requests = await PickupRequest.find({ operator: req.operator._id }).sort({
    createdAt: -1,
  })

  res.send({
    ...getOperatorData(req.operator, requests),
    scheduledCount: countStatus(requests, 'SCHEDULED'),
    collectedWeight: getCollectedWeight(requests),
    requests,
  })
})

router.put('/:id', async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const phone = String(req.body?.phone || '').trim()

  if (!name) return res.status(400).send({ message: 'Full name is required' })
  if (!isValidPhone(phone)) {
    return res.status(400).send({ message: 'Enter a valid phone number' })
  }

  req.operator.set({ name, phone, isActive: req.body.isActive !== false })
  await req.operator.save()
  if (!req.operator.isActive) await logOutEverywhere(req.operator)

  res.send({ message: 'Operator updated' })
})

router.patch('/:id/status', async (req, res) => {
  req.operator.isActive = req.body?.isActive === true
  await req.operator.save()
  if (!req.operator.isActive) await logOutEverywhere(req.operator)

  res.send({ message: 'Status updated' })
})

router.delete('/:id', async (req, res) => {
  if (await PickupRequest.exists({ operator: req.operator._id })) {
    return res
      .status(400)
      .send({ message: 'This operator has collection records, deactivate the account instead' })
  }

  await logOutEverywhere(req.operator)
  await mongoose.connection.collection('account').deleteMany({ userId: req.operator._id })
  await req.operator.deleteOne()
  res.send({ message: 'Operator deleted' })
})

export default router
