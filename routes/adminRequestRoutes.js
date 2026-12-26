import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Payment from '../models/Payment.js'
import PickupRequest from '../models/PickupRequest.js'
import User from '../models/User.js'
import { formatDate } from '../utils/format.js'
import { notifyCustomer, notifyOldOperator, notifyOperator } from '../utils/notify.js'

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
    res
      .status(400)
      .send({ message: 'This request has changed, refresh the page and try again' })
  }
  return request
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

  const request = await updateRequest(req, res, ['REQUESTED'], {
    $set: { status: 'APPROVED', operator: operator._id },
    $push: { history: { status: 'APPROVED' } },
  })
  if (!request) return

  const { requestNumber, area } = request
  await notifyCustomer(
    request,
    'APPROVED',
    'Request approved',
    `${requestNumber} is approved. ${operator.name} will confirm your pickup time.`
  )
  await notifyOperator(
    request,
    'ASSIGNED',
    'New pickup assigned',
    `${requestNumber} in ${area.name}. Please confirm a time.`
  )
  res.send(request)
})

router.patch('/:id/operator', async (req, res) => {
  const operator = await findActiveOperator(req.body?.operatorId)
  if (!operator) return res.status(400).send({ message: 'Choose an active operator' })

  const oldRequest = await PickupRequest.findById(req.params.id)
  const request = await updateRequest(req, res, ['APPROVED', 'SCHEDULED'], {
    $set: { operator: operator._id },
  })
  if (!request) return

  const { requestNumber, area, status, scheduledDate, scheduledSlot } = request
  if (!operator._id.equals(oldRequest.operator)) {
    await notifyOldOperator(
      oldRequest.operator,
      'Pickup moved',
      `${requestNumber} now belongs to another operator.`
    )
    await notifyOperator(
      request,
      'ASSIGNED',
      'New pickup assigned',
      status === 'SCHEDULED'
        ? `${requestNumber} in ${area.name}, on ${formatDate(scheduledDate)}, ${scheduledSlot}.`
        : `${requestNumber} in ${area.name}. Please confirm a time.`
    )
    await notifyCustomer(
      request,
      'ASSIGNED',
      'Your operator has changed',
      `${operator.name} will collect ${requestNumber}.`
    )
  }
  res.send(request)
})

router.patch('/:id/reject', async (req, res) => {
  const reason = String(req.body?.reason || '').trim()
  if (!reason) return res.status(400).send({ message: 'Enter a reason before you reject' })
  if (reason.length > 500) {
    return res.status(400).send({ message: 'Keep the reason under 500 characters' })
  }

  const request = await updateRequest(req, res, beforeCollection, {
    $set: { status: 'REJECTED', rejectionReason: reason },
    $push: { history: { status: 'REJECTED' } },
  })
  if (!request) return

  const { requestNumber } = request
  await notifyCustomer(
    request,
    'REJECTED',
    'Request not accepted',
    `We could not accept ${requestNumber}. Open it to see why.`
  )
  await notifyOperator(
    request,
    'REJECTED',
    'Request rejected',
    `An admin rejected ${requestNumber}. No pickup is needed.`
  )
  res.send(request)
})

router.patch('/:id/cancel', async (req, res) => {
  const request = await updateRequest(req, res, beforeCollection, {
    $set: { status: 'CANCELLED' },
    $push: { history: { status: 'CANCELLED' } },
  })
  if (!request) return

  const { requestNumber } = request
  await notifyCustomer(
    request,
    'CANCELLED',
    'Request cancelled',
    `An admin cancelled ${requestNumber} for you.`
  )
  await notifyOperator(
    request,
    'CANCELLED',
    'Request cancelled',
    `An admin cancelled ${requestNumber}. No pickup is needed.`
  )
  res.send(request)
})

export default router
