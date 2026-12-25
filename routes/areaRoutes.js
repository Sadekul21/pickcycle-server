import express from 'express'
import Area from '../models/Area.js'

const router = express.Router()

router.get('/', async (req, res) => {
  const areas = await Area.find({ isActive: true }).sort({ name: 1 })
  res.send(areas)
})

export default router
