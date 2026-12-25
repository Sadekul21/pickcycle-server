import express from 'express'
import Category from '../models/Category.js'

const router = express.Router()

router.get('/', async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ createdAt: 1, _id: 1 })
  res.send(categories)
})

router.get('/:slug', async (req, res) => {
  const category = await Category.findOne({
    slug: req.params.slug,
    isActive: true,
  })

  if (!category) {
    return res.status(404).send({ message: 'Category not found' })
  }
  res.send(category)
})

export default router
