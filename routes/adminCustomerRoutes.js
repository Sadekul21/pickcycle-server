import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import PickupRequest from '../models/PickupRequest.js'
import User from '../models/User.js'
import { countStatus, getCollectedWeight, getTotalPaid } from '../utils/requestStats.js'

const router = express.Router()

const getCustomerData = (customer, requests) => ({
  _id: customer._id,
  name: customer.name,
  email: customer.email,
  phone: customer.phone,
  image: customer.image,
  createdAt: customer.createdAt,
  lastActive: requests[0]?.createdAt || customer.createdAt,
  requestCount: requests.length,
  collectedWeight: getCollectedWeight(requests),
  totalPaid: getTotalPaid(requests),
})

const getUsualArea = (requests) => {
  const counts = {}
  for (const { area } of requests) {
    const name = `${area.name}, ${area.city}`
    counts[name] = (counts[name] || 0) + 1
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || ''
}

router.use(verifyToken, verifyRole('admin'))

router.get('/', async (req, res) => {
  const [customers, requests] = await Promise.all([
    User.find({ role: 'customer' }),
    PickupRequest.find()
      .select('customer.id createdAt items.actualWeight finalFee paymentStatus')
      .sort({ createdAt: -1 }),
  ])

  res.send(
    customers.map((customer) =>
      getCustomerData(
        customer,
        requests.filter((request) => request.customer.id.equals(customer._id))
      )
    )
  )
})

router.get('/:id', async (req, res) => {
  const { id } = req.params
  const customer =
    mongoose.isValidObjectId(id) && (await User.findOne({ _id: id, role: 'customer' }))
  if (!customer) return res.status(404).send({ message: 'Customer not found' })

  const requests = await PickupRequest.find({ 'customer.id': customer._id }).sort({
    createdAt: -1,
  })

  res.send({
    ...getCustomerData(customer, requests),
    completedCount: countStatus(requests, 'COMPLETED'),
    usualArea: getUsualArea(requests),
    requests,
  })
})

export default router
