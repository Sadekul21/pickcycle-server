import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Payment from '../models/Payment.js'
import PickupRequest from '../models/PickupRequest.js'
import User from '../models/User.js'

const router = express.Router()

const beforeCollection = ['REQUESTED', 'APPROVED', 'SCHEDULED']

const findActiveOperator = (id) =>
  mongoose.isValidObjectId(id)
    ? User.findOne({ _id: id, role: 'operator', isActive: { $ne: false } })
    : null

const updateRequest = async (req, res, statuses, changes) => {
  const request = await PickupRequest.findOneAndUpdate(
    { _id: req.params.id, status: { $in: statuses } },
    changes,
    { returnDocument: 'after' }
  ).populate('operator', 'name phone')

  if (!request) {
    return res
      .status(400)
      .send({ message: 'This request has changed, refresh the page and try again' })
  }
  res.send(request)
}

router.use(verifyToken, verifyRole('admin'))

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).send({ message: 'Request not found' })
  }
  next()
})

router.get('/', async (req, res) => {
  const requests = await PickupRequest.find()
    .sort({ createdAt: -1 })
    .populate('operator', 'name phone')
  res.send(requests)
})

router.get('/:id', async (req, res) => {
  const { id } = req.params
  const [request, payment] = await Promise.all([
    PickupRequest.findById(id).populate('operator', 'name phone'),
    Payment.findOne({ request: id }).select('-checkoutUrl').sort({ createdAt: -1 }),
  ])

  if (!request) return res.status(404).send({ message: 'Request not found' })
  res.send({ ...request.toObject(), payment })
})

router.patch('/:id/approve', async (req, res) => {
  const operator = await findActiveOperator(req.body?.operatorId)
  if (!operator) return res.status(400).send({ message: 'Choose an active operator' })

  await updateRequest(req, res, ['REQUESTED'], {
    $set: { status: 'APPROVED', operator: operator._id },
    $push: { history: { status: 'APPROVED' } },
  })
})

router.patch('/:id/operator', async (req, res) => {
  const operator = await findActiveOperator(req.body?.operatorId)
  if (!operator) return res.status(400).send({ message: 'Choose an active operator' })

  await updateRequest(req, res, ['APPROVED', 'SCHEDULED'], {
    $set: { operator: operator._id },
  })
})

router.patch('/:id/reject', async (req, res) => {
  const reason = String(req.body?.reason || '').trim()
  if (!reason) return res.status(400).send({ message: 'Enter a reason before you reject' })
  if (reason.length > 500) {
    return res.status(400).send({ message: 'Keep the reason under 500 characters' })
  }

  await updateRequest(req, res, beforeCollection, {
    $set: { status: 'REJECTED', rejectionReason: reason },
    $push: { history: { status: 'REJECTED' } },
  })
})

router.patch('/:id/cancel', async (req, res) => {
  await updateRequest(req, res, beforeCollection, {
    $set: { status: 'CANCELLED' },
    $push: { history: { status: 'CANCELLED' } },
  })
})

export default router
