import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDB } from './db.js'
import adminAreaRoutes from './routes/adminAreaRoutes.js'
import adminCategoryRoutes from './routes/adminCategoryRoutes.js'
import adminCenterRoutes from './routes/adminCenterRoutes.js'
import adminCustomerRoutes from './routes/adminCustomerRoutes.js'
import adminOperatorRoutes from './routes/adminOperatorRoutes.js'
import adminRequestRoutes from './routes/adminRequestRoutes.js'
import areaRoutes from './routes/areaRoutes.js'
import assistantRoutes from './routes/assistantRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import notificationRoutes from './routes/notificationRoutes.js'
import operatorRecyclingRoutes from './routes/operatorRecyclingRoutes.js'
import operatorRequestRoutes from './routes/operatorRequestRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import requestRoutes from './routes/requestRoutes.js'
import statsRoutes from './routes/statsRoutes.js'
import stripeWebhook from './routes/stripeWebhook.js'
import uploadRoutes from './routes/uploadRoutes.js'
import userRoutes from './routes/userRoutes.js'

const app = express()
const port = process.env.PORT || 5000

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((url) => url.trim())

app.use(cors({ origin: allowedOrigins, credentials: true }))

app.get('/', (req, res) => {
  res.send({ message: 'PickCycle server is running' })
})

app.use(async (req, res, next) => {
  try {
    await connectDB()
    next()
  } catch (error) {
    console.error('Could not connect to MongoDB:', error.message)
    res.status(500).send({ message: 'Database connection failed' })
  }
})

app.get('/health', (req, res) => {
  res.send({ message: 'Server and database are working' })
})

app.use('/stripe/webhook', stripeWebhook)
app.use(express.json())

app.use('/categories', categoryRoutes)
app.use('/areas', areaRoutes)
app.use('/requests', requestRoutes)
app.use('/payments', paymentRoutes)
app.use('/notifications', notificationRoutes)
app.use('/assistant', assistantRoutes)
app.use('/stats', statsRoutes)
app.use('/users', userRoutes)
app.use('/uploads', uploadRoutes)

app.use('/operator/requests', operatorRequestRoutes)
app.use('/operator/recycling', operatorRecyclingRoutes)

app.use('/admin/categories', adminCategoryRoutes)
app.use('/admin/areas', adminAreaRoutes)
app.use('/admin/operators', adminOperatorRoutes)
app.use('/admin/customers', adminCustomerRoutes)
app.use('/admin/requests', adminRequestRoutes)
app.use('/admin/centers', adminCenterRoutes)

app.use((req, res) => {
  res.status(404).send({ message: 'Route not found' })
})

app.use((error, req, res, next) => {
  console.error(error)
  res.status(500).send({ message: 'Something went wrong on the server' })
})

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`PickCycle server listening on port ${port}`)
  })
}

export default app
