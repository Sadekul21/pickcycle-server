import express from 'express'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import {
  getCategoryWeights,
  getMonthlyCollections,
  getMonths,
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

export default router
