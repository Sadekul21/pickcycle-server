import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from './db.js'
import Area from './models/Area.js'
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

const areas = [
  {
    name: 'Bangsar',
    city: 'Kuala Lumpur',
    description: 'Homes and shops around Jalan Telawi and Bangsar Baru.',
  },
  {
    name: 'Cheras',
    city: 'Kuala Lumpur',
    description: 'Taman Connaught, Taman Midah and nearby streets.',
  },
  {
    name: 'SS2',
    city: 'Petaling Jaya',
    description: 'SS2 and the shops around the square.',
  },
  {
    name: 'Subang Jaya',
    city: 'Selangor',
    description: 'SS14 to SS19 and Subang town centre.',
  },
]

const addMissing = async (Model, items, key) => {
  let added = 0
  for (const item of items) {
    const exists = await Model.exists({ [key]: item[key] })
    if (exists) continue

    await Model.create(item)
    added++
  }
  return added
}

try {
  await connectDB()

  const newCategories = await addMissing(Category, categories, 'slug')
  const newAreas = await addMissing(Area, areas, 'name')

  console.log(`Seeding finished, ${newCategories} categories and ${newAreas} areas added`)
} catch (error) {
  console.error('Seeding failed:', error.message)
} finally {
  await mongoose.disconnect()
}
