// Ora back end: owner accounts, the dashboard API, public booking pages and the chat box.
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { prisma } from './db.js'
import { UPLOADS_DIR } from './paths.js'
import { HttpError } from './lib/http.js'
import { aiEnabled } from './lib/chatbot.js'
import authRoutes from './routes/auth.js'
import ownerRoutes from './routes/owner.js'
import publicRoutes from './routes/public.js'
import chatRoutes from './routes/chat.js'

const app = express()
const port = process.env.PORT || 3001

app.set('trust proxy', 'loopback') // the Vite dev server forwards requests from the browser
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }))

// Health check: answers "ok" only if the database also answers.
app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', database: 'ok', chat: aiEnabled() ? 'ai' : 'free' })
  } catch (error) {
    console.error('Health check: database error', error)
    res.status(503).json({ status: 'error', database: 'error' })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/owner', ownerRoutes)
app.use('/api/public', publicRoutes)
app.use('/api/public', chatRoutes)

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }))

// One place that turns errors into JSON answers. Express 5 sends errors from async routes here.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' })
})

app.listen(port, () => {
  console.log(`Ora back end listening on http://localhost:${port}`)
  console.log(aiEnabled() ? 'Chat box: AI mode (Claude)' : 'Chat box: free mode (add ANTHROPIC_API_KEY to backend/.env for AI)')
})
