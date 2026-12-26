import express from 'express'
import mongoose from 'mongoose'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import Category from '../models/Category.js'
import PickupRequest from '../models/PickupRequest.js'

const router = express.Router()

const getSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const readCategory = (body = {}) => ({
  name: String(body.name || '').trim(),
  description: String(body.description || '').trim(),
  pricePerKg: Math.round(Number(body.pricePerKg) * 100) / 100,
  examples: Array.isArray(body.examples)
    ? body.examples.map((item) => String(item).trim()).filter(Boolean)
    : [],
  image: String(body.image || ''),
  isActive: body.isActive !== false,
})

const checkCategory = async (data, current) => {
  const slug = getSlug(data.name)

  if (!data.name) return 'Category name is required'
  if (data.name.length > 40) return 'Keep the name under 40 characters'
  if (!slug) return 'Use English letters or numbers in the name'
  if (!(data.pricePerKg > 0 && data.pricePerKg <= 1000)) {
    return 'Enter a price between RM 0.01 and RM 1000'
  }
  if (!data.description) return 'Description is required'
  if (data.description.length > 300) return 'Keep the description under 300 characters'
  if (!data.image) return 'A category image is required'
  if (
    data.image !== current?.image &&
    !data.image.startsWith('https://res.cloudinary.com/')
  ) {
    return 'Upload a valid image'
  }

  const sameName = await Category.exists({
    _id: { $ne: current?._id },
    $or: [{ name: data.name }, { slug }],
  })
  return sameName ? 'A category with this name already exists' : null
}

router.use(verifyToken, verifyRole('admin'))

router.param('id', async (req, res, next, id) => {
  req.category = mongoose.isValidObjectId(id) && (await Category.findById(id))
  if (!req.category) return res.status(404).send({ message: 'Category not found' })
  next()
})

const countRequests = (category) =>
  PickupRequest.countDocuments({ 'items.category': category._id })

router.get('/', async (req, res) => {
  const categories = await Category.find().sort({ createdAt: 1, _id: 1 })
  const counts = await Promise.all(categories.map(countRequests))

  res.send(
    categories.map((category, index) => ({
      ...category.toObject(),
      requestCount: counts[index],
    }))
  )
})

router.get('/:id', async (req, res) => {
  const requestCount = await countRequests(req.category)
  res.send({ ...req.category.toObject(), requestCount })
})

router.post('/', async (req, res) => {
  const data = readCategory(req.body)
  const message = await checkCategory(data)
  if (message) return res.status(400).send({ message })

  const category = await Category.create({
    ...data,
    slug: getSlug(data.name),
    priceHistory: [{ price: data.pricePerKg }],
  })
  res.status(201).send(category)
})

router.put('/:id', async (req, res) => {
  const { category } = req
  const data = readCategory(req.body)
  const message = await checkCategory(data, category)
  if (message) return res.status(400).send({ message })

  if (data.pricePerKg !== category.pricePerKg) {
    if (category.priceHistory.length === 0) {
      category.priceHistory.push({ price: category.pricePerKg, date: category.createdAt })
    }
    category.priceHistory.push({ price: data.pricePerKg })
  }

  category.set(data)
  await category.save()
  res.send(category)
})

router.patch('/:id/status', async (req, res) => {
  req.category.isActive = req.body?.isActive === true
  await req.category.save()
  res.send(req.category)
})

router.delete('/:id', async (req, res) => {
  if (await countRequests(req.category)) {
    return res
      .status(400)
      .send({ message: 'This category is used in requests, deactivate it instead' })
  }

  await req.category.deleteOne()
  res.send({ message: 'Category deleted' })
})

export default router
