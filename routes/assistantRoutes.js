import express from 'express'
import { verifyRole, verifyToken } from '../middleware/verifyToken.js'
import { askAssistant } from '../utils/assistant.js'

const router = express.Router()

const maxLength = 500
const maxMessages = 11

const readMessages = (messages) => {
  if (!Array.isArray(messages)) return []

  const recent = messages.slice(-maxMessages).map((message) => ({
    role: message?.role === 'assistant' ? 'assistant' : 'user',
    text: String(message?.text || '').trim().slice(0, 2000),
  }))
  const firstQuestion = recent.findIndex(({ role }) => role === 'user')
  return recent.slice(Math.max(firstQuestion, 0)).filter(({ text }) => text)
}

router.post('/', verifyToken, verifyRole('customer'), async (req, res) => {
  const messages = readMessages(req.body?.messages)
  const question = messages.at(-1)

  if (question?.role !== 'user') {
    return res.status(400).send({ message: 'Type a question first' })
  }
  if (question.text.length > maxLength) {
    return res.status(400).send({ message: `Keep your question under ${maxLength} characters` })
  }

  const reply = await askAssistant(messages)
  if (!reply) {
    return res.status(503).send({ message: 'Please try again in a moment.' })
  }
  res.send({ reply })
})

export default router
