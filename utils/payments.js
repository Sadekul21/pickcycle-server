import Stripe from 'stripe'
import Payment from '../models/Payment.js'
import PickupRequest from '../models/PickupRequest.js'
import { formatPrice } from './format.js'
import { notifyAdmins, notifyCustomer, notifyOperator } from './notify.js'

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim()

const toSen = (amount) => Math.round(amount * 100)

export const getResultUrl = (requestId) => `${clientUrl}/payment/${requestId}`

export const createPayment = async (request, attempt) => {
  const resultUrl = getResultUrl(request.id)

  const session = await stripe.checkout.sessions.create(
    {
      mode: 'payment',
      allowed_payment_method_types: ['card'],
      adaptive_pricing: { enabled: false },
      customer_email: request.customer.email,
      client_reference_id: request.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'myr',
            unit_amount: toSen(request.finalFee),
            product_data: {
              name: `Waste collection ${request.requestNumber}`,
              description: request.items.map(({ name }) => name).join(', '),
            },
          },
        },
      ],
      success_url: resultUrl,
      cancel_url: `${resultUrl}?cancelled=true`,
    },
    { idempotencyKey: `${request.id}-${attempt}` }
  )

  const payment = await Payment.findOneAndUpdate(
    { sessionId: session.id },
    {
      $setOnInsert: {
        request: request._id,
        requestNumber: request.requestNumber,
        customer: request.customer.id,
        amount: request.finalFee,
        checkoutUrl: session.url,
      },
    },
    { upsert: true, returnDocument: 'after' }
  )

  await PickupRequest.updateOne(
    { _id: request._id, status: 'AWAITING_PAYMENT' },
    { $set: { paymentStatus: 'PENDING' } }
  )
  return payment
}

const notifyPaid = async (request) => {
  const { requestNumber, finalFee } = request
  const title = 'Payment received'
  const fee = formatPrice(finalFee)

  await notifyCustomer(request, 'PAID', title, `We received ${fee} for ${requestNumber}.`)
  await notifyOperator(
    request,
    'PAID',
    title,
    `${requestNumber} is paid. You can record the recycling now.`
  )
  await notifyAdmins(request, 'PAID', title, `${fee} for ${requestNumber}.`)
}

const savePaid = async (payment, session) => {
  const isCorrect =
    session.client_reference_id === String(payment.request) &&
    session.currency === payment.currency &&
    session.amount_total === toSen(payment.amount)
  if (!isCorrect) {
    throw new Error(`Stripe details don't match payment ${payment.id}`)
  }

  const { id: transactionId, latest_charge: charge } = session.payment_intent
  const { card } = charge.payment_method_details
  const paidAt = new Date(charge.created * 1000)

  const request = await PickupRequest.findOneAndUpdate(
    { _id: payment.request, status: 'AWAITING_PAYMENT' },
    {
      $set: { status: 'PAID', paymentStatus: 'PAID' },
      $push: { history: { status: 'PAID', date: paidAt } },
    },
    { returnDocument: 'after' }
  )
  if (request) await notifyPaid(request)

  return Payment.findByIdAndUpdate(
    payment._id,
    {
      $set: {
        status: 'PAID',
        transactionId,
        method: card ? `Card ending ${card.last4}` : 'Card',
        paidAt,
      },
    },
    { returnDocument: 'after' }
  )
}

const saveUnpaid = async (payment, session) => {
  const error = session.payment_intent?.last_payment_error
  const status = error ? 'FAILED' : 'UNPAID'

  await PickupRequest.updateOne(
    { _id: payment.request, status: 'AWAITING_PAYMENT' },
    { $set: { paymentStatus: status } }
  )

  return Payment.findByIdAndUpdate(
    payment._id,
    { $set: { status, failureReason: error?.message || '' } },
    { returnDocument: 'after' }
  )
}

export const checkPayment = async (payment, hasLeft = false) => {
  if (payment.status !== 'PENDING') return payment

  const session = await stripe.checkout.sessions.retrieve(payment.sessionId, {
    expand: ['payment_intent.latest_charge'],
  })

  if (session.payment_status === 'paid') return savePaid(payment, session)
  if (session.status === 'complete') return payment

  if (session.status === 'open') {
    if (!hasLeft) return payment
    try {
      await stripe.checkout.sessions.expire(session.id)
    } catch {
      return checkPayment(payment)
    }
  }
  return saveUnpaid(payment, session)
}
