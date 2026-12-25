import express from 'express'
import { verifyToken } from '../middleware/verifyToken.js'

const router = express.Router()

router.get('/me', verifyToken, (req, res) => {
  const { _id, name, email, phone, image, role } = req.user
  res.send({ _id, name, email, phone, image, role })
})

export default router
