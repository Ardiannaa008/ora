// POST /api/public/salons/:slug/chat  { messages: [{ role, content }, ...] }
import { Router } from 'express'
import { prisma } from '../db.js'
import { badRequest } from '../lib/http.js'
import { rateLimit } from '../lib/rateLimit.js'
import { answerChat } from '../lib/chatbot.js'
import { salonBySlug } from './public.js'

const router = Router()

// Protects the salon (and the AI bill) from someone sending thousands of messages.
const chatLimit = rateLimit({
  max: 30,
  windowMs: 60 * 60 * 1000,
  key: (req) => `${req.ip}:${req.params.slug}`,
  message: 'You have sent a lot of messages. Please call the salon or try again later.',
})

const MAX_MESSAGES = 10 // only the last few messages are sent, to keep each question cheap
const MAX_LENGTH = 500

router.post('/salons/:slug/chat', chatLimit, async (req, res) => {
  const salon = await salonBySlug(req, req.params.slug)
  if (!salon.chatbotEnabled) throw badRequest('The chat is turned off for this salon.')

  const raw = Array.isArray(req.body.messages) ? req.body.messages.slice(-MAX_MESSAGES) : []
  const messages = raw
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_LENGTH) }))
  while (messages.length && messages[0].role !== 'user') messages.shift() // must start with the client
  if (!messages.length || messages[messages.length - 1].role !== 'user') throw badRequest('Please type a question.')

  const [services, staff, openingHours, faqs] = await Promise.all([
    prisma.service.findMany({ where: { salonId: salon.id, active: true }, orderBy: { createdAt: 'asc' } }),
    prisma.user.findMany({ where: { salonId: salon.id, active: true, services: { some: {} } }, select: { name: true } }),
    prisma.openingHours.findMany({ where: { salonId: salon.id } }),
    prisma.faq.findMany({ where: { salonId: salon.id }, orderBy: { sortOrder: 'asc' } }),
  ])

  const result = await answerChat({ salon, services, staff, openingHours, faqs }, messages, { visitorKey: req.ip })
  res.json(result)
})

export default router
