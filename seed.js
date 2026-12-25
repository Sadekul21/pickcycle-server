import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from './db.js'
import Category from './models/Category.js'

const categories = [
  {
    name: 'Plastic',
    slug: 'plastic',
    description:
      'Bottles, tubs and clean packaging. Give them a quick rinse and leave the caps on.',
    examples: [
      'Drink bottles',
      'Food tubs',
      'Shampoo and detergent bottles',
      'Clean plastic packaging',
    ],
    pricePerKg: 0.8,
    image: '/images/categories/plastic.jpg',
    isActive: true,
  },
  {
    name: 'Paper',
    slug: 'paper',
    description:
      'Newspapers, office paper and flattened boxes. Keep it dry and free of food.',
    examples: ['Cardboard boxes', 'Newspapers and magazines', 'Office paper', 'Books'],
    pricePerKg: 0.5,
    image: '/images/categories/paper.jpg',
    isActive: true,
  },
  {
    name: 'Glass',
    slug: 'glass',
    description:
      'Jars and bottles in any colour. Rinse them and leave them whole where you can.',
    examples: ['Drink bottles', 'Food jars', 'Sauce bottles'],
    pricePerKg: 0.6,
    image: '/images/categories/glass.jpg',
    isActive: true,
  },
  {
    name: 'Organic',
    slug: 'organic',
    description:
      'Kitchen scraps and garden cuttings that can go to compost. No plastic bags, please.',
    examples: [
      'Fruit and vegetable scraps',
      'Coffee grounds',
      'Leaves and cuttings',
      'Eggshells',
    ],
    pricePerKg: 0.4,
    image: '/images/categories/organic.jpg',
    isActive: true,
  },
  {
    name: 'Metal',
    slug: 'metal',
    description: 'Drink cans, food tins and clean foil. Empty them and give them a rinse.',
    examples: ['Drink cans', 'Food tins', 'Clean foil', 'Metal lids'],
    pricePerKg: 1.2,
    image: '/images/categories/metal.jpg',
    isActive: false,
  },
  {
    name: 'E-waste',
    slug: 'e-waste',
    description: 'Old phones, cables and small electronics. Remove any batteries first.',
    examples: ['Phones and chargers', 'Cables', 'Keyboards and mice', 'Circuit boards'],
    pricePerKg: 0.9,
    image: '/images/categories/e-waste.jpg',
    isActive: false,
  },
]

try {
  await connectDB()

  let added = 0
  for (const category of categories) {
    const exists = await Category.exists({ slug: category.slug })
    if (exists) continue

    await Category.create(category)
    added++
  }

  console.log(`Seeding finished, ${added} categories added`)
} catch (error) {
  console.error('Seeding failed:', error.message)
} finally {
  await mongoose.disconnect()
}
