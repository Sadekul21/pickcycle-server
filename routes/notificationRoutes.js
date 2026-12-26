import express from 'express'
import mongoose from 'mongoose'
import { verifyToken } from '../middleware/verifyToken.js'
import Notification from '../models/Notification.js'

const router = express.Router()

router.use(verifyToken)

router.get('/', async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
  res.send(notifications)
})

router.get('/unread-count', async (req, res) => {
  const count = await Notification.countDocuments({ user: req.user._id, isRead: false })
  res.send({ count })
})

router.patch('/read-all', async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { $set: { isRead: true } }
  )
  res.send({ message: 'All notifications are read' })
})

router.patch('/:id/read', async (req, res) => {
  const { id } = req.params
  const notification =
    mongoose.isValidObjectId(id) &&
    (await Notification.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { isRead: true } },
      { returnDocument: 'after' }
    ))

  if (!notification) return res.status(404).send({ message: 'Notification not found' })
  res.send(notification)
})

export default router
