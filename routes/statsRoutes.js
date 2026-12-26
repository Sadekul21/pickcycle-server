import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import User from '../models/User.js'
import {
  getAreaStats,
  getCategoryWeights,
  getCenterStats,
  getMonthlyCollections,
  getMonthlyRequests,
  getMonthlyRevenue,
  getMonths,
  getMonthStart,
  getStatusCounts,
  getTotals,
} from '../utils/statistics.js'

const router = express.Router()

router.use(verifyToken)

router.get('/customer', verifyRole('customer'), async (req, res) => {
  const match = { 'customer.id': req.user._id }
  const [statuses, totals, monthly] = await Promise.all([
    getStatusCounts(match),
    getTotals(match),
    getMonthlyCollections(match, getMonths(6)),
  ])
  res.send({ statuses, totals, monthly })
})

router.get('/operator', verifyRole('operator'), async (req, res) => {
  const match = { operator: req.user._id }
  const [statuses, totals, monthly, categories] = await Promise.all([
    getStatusCounts(match),
    getTotals(match),
    getMonthlyCollections(match, getMonths(6)),
    getCategoryWeights(match),
  ])
  res.send({ statuses, totals, monthly, categories })
})

router.get('/admin', verifyRole('admin'), async (req, res) => {
  const months = getMonths(6)
  const [customers, operators, statuses, totals, requests, revenue, categories] =
    await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'operator' }),
      getStatusCounts({}),
      getTotals({}),
      getMonthlyRequests({}, months),
      getMonthlyRevenue(months),
      getCategoryWeights({}),
    ])
  res.send({ customers, operators, statuses, totals, requests, revenue, categories })
})

const readId = (id) => (id ? new mongoose.Types.ObjectId(id) : undefined)

router.get('/reports', verifyRole('admin'), async (req, res) => {
  const { months: period = '6', area: areaId, material: materialId } = req.query
  const ids = [areaId, materialId].filter(Boolean)

  if (!['1', '3', '6'].includes(period)) {
    return res.status(400).send({ message: 'Choose a valid period' })
  }
  if (!ids.every((id) => mongoose.isObjectIdOrHexString(id))) {
    return res.status(400).send({ message: 'Choose a valid area and material' })
  }

  const months = getMonths(Number(period))
  const area = readId(areaId)
  const material = readId(materialId)
  const match = {
    ...(area && { 'area.id': area }),
    ...(material && { 'items.category': material }),
  }
  const collected = { ...match, collectedAt: { $gte: getMonthStart(months[0]) } }

  const [requests, collections, revenue, totals, areas, centers] = await Promise.all([
    getMonthlyRequests(match, months),
    getMonthlyCollections(match, months, material),
    getMonthlyRevenue(months, area, material),
    getTotals(collected, material),
    getAreaStats(collected, material),
    getCenterStats(collected, material),
  ])

  res.send({
    monthly: months.map((month, index) => ({
      month,
      requests: requests[index].count,
      weight: collections[index].weight,
      revenue: revenue[index].revenue,
    })),
    totals,
    areas,
    centers,
  })
})

export default router
