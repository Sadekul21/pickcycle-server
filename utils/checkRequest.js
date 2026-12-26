import { timeSlots } from '../models/PickupRequest.js'

const maxWeight = 1000

export const getToday = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' })

export const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = new Date(value)
  return !isNaN(date) && date.toISOString().startsWith(value)
}

export const checkRequest = ({ items, address, preferredDate, preferredSlot, instructions }) => {
  if (!Array.isArray(items) || items.length === 0) {
    return 'Choose at least one category'
  }

  const categoryIds = items.map((item) => String(item?.category))
  if (new Set(categoryIds).size !== items.length) {
    return 'Each category can only be added once'
  }

  for (const item of items) {
    const weight = Number(item?.estimatedWeight)
    if (!(weight > 0 && weight <= maxWeight)) {
      return `Enter a weight between 0 and ${maxWeight} kg`
    }
    if (String(item.description || '').length > 300) {
      return 'Keep each description under 300 characters'
    }
    if (item.image && !String(item.image).startsWith('https://res.cloudinary.com/')) {
      return 'Upload a valid photo'
    }
  }

  const addressText = String(address || '').trim()
  if (!addressText) return 'Pickup address is required'
  if (addressText.length > 200) return 'Keep the address under 200 characters'

  if (!isValidDate(String(preferredDate))) return 'Choose a pickup date'
  if (preferredDate <= getToday()) return 'Choose a date from tomorrow onwards'
  if (!timeSlots.includes(preferredSlot)) return 'Choose a time slot'

  if (String(instructions || '').length > 500) {
    return 'Keep the instructions under 500 characters'
  }

  return null
}
