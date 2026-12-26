import express from 'express'
import Payment from '../models/Payment.js'
import { checkPayment, stripe } from '../utils/payments.js'

const router = express.Router()

router.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  let event
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch {
    return res.status(400).send({ message: 'Invalid Stripe signature' })
  }

  if (event.type.startsWith('checkout.session.')) {
    const payment = await Payment.findOne({ sessionId: event.data.object.id })
    if (payment) await checkPayment(payment)
  }
  res.send({ received: true })
})

export default router
