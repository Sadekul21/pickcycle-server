import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Payment from '../models/Payment.js'
import PickupRequest from '../models/PickupRequest.js'
import { checkPayment, createPayment, getResultUrl } from '../utils/payments.js'

const router = express.Router()

const smallestPayment = 2

router.use(verifyToken, verifyRole('customer'))

router.get('/', async (req, res) => {
  const payments = await Payment.find({
    customer: req.user._id,
    status: { $ne: 'UNPAID' },
  }).sort({ createdAt: -1 })
  res.send(payments)
})

router.get('/:id', async (req, res) => {
  const { id } = req.params
  const payment =
    mongoose.isValidObjectId(id) &&
    (await Payment.findOne({ _id: id, customer: req.user._id }).populate(
      'request',
      'status paymentStatus items'
    ))

  if (!payment) return res.status(404).send({ message: 'Payment not found' })
  res.send(payment)
})

router.post('/checkout', async (req, res) => {
  const { requestId } = req.body || {}
  const request =
    mongoose.isValidObjectId(requestId) &&
    (await PickupRequest.findOne({ _id: requestId, 'customer.id': req.user._id }))

  if (!request) return res.status(404).send({ message: 'Request not found' })
  if (request.paymentStatus === 'PAID') {
    return res.status(400).send({ message: 'This request has already been paid' })
  }
  if (request.status !== 'AWAITING_PAYMENT') {
    return res.status(400).send({ message: 'This request isn’t ready for payment yet' })
  }
  if (request.finalFee < smallestPayment) {
    return res
      .status(400)
      .send({ message: 'Card payments start from RM 2.00, please contact us to pay this fee' })
  }

  const payments = await Payment.find({ request: request._id })
  const pending = payments.find(({ status }) => status === 'PENDING')

  if (pending) {
    const { status, checkoutUrl } = await checkPayment(pending)
    if (status === 'PENDING') return res.send({ url: checkoutUrl })
    if (status === 'PAID') return res.send({ url: getResultUrl(request.id) })
  }

  const { checkoutUrl } = await createPayment(request, payments.length)
  res.send({ url: checkoutUrl })
})

router.post('/check', async (req, res) => {
  const { requestId, cancelled } = req.body || {}
  const payment =
    mongoose.isValidObjectId(requestId) &&
    (await Payment.findOne({ request: requestId, customer: req.user._id }).sort({
      createdAt: -1,
    }))

  if (!payment) return res.status(404).send({ message: 'Payment not found' })
  res.send(await checkPayment(payment, cancelled === true))
})

export default router
