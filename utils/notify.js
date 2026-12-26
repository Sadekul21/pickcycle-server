import Notification from '../models/Notification.js'
import User from '../models/User.js'

const saveNotifications = async (users, message) => {
  try {
    await Notification.insertMany(users.map((user) => ({ user, ...message })))
  } catch (error) {
    console.error('Could not save a notification:', error.message)
  }
}

export const notifyCustomer = (request, type, title, text) =>
  saveNotifications([request.customer.id], { request: request._id, type, title, text })

export const notifyOperator = async (request, type, title, text) => {
  if (!request.operator) return
  await saveNotifications([request.operator], { request: request._id, type, title, text })
}

export const notifyOldOperator = (operator, title, text) =>
  saveNotifications([operator], { type: 'CANCELLED', title, text })

export const notifyAdmins = async (request, type, title, text) => {
  const admins = await User.find({ role: 'admin', isActive: { $ne: false } }).select('_id')
  await saveNotifications(admins, { request: request._id, type, title, text })
}
