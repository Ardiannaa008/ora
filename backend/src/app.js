// The Ora back end as an Express app (server.js starts it; the tests start it on a free port).
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import session from 'express-session'
import { prisma } from './db.js'
import { UPLOADS_DIR } from './paths.js'
import { HttpError } from './lib/http.js'
import { passport } from './lib/auth.js'
import { PrismaSessionStore } from './lib/sessionStore.js'
import { aiEnabled } from './lib/chatbot.js'
import authRoutes from './routes/auth.js'
import ownerRoutes from './routes/owner.js'
import staffRoutes from './routes/staff.js'
import adminRoutes from './routes/admin.js'
import publicRoutes from './routes/public.js'
import chatRoutes from './routes/chat.js'

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET is missing in backend/.env. Run `npm run db:migrate` to create it.')
}

export const app = express()

app.set('trust proxy', 'loopback') // the Vite dev server forwards requests from the browser
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173', credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use(
  session({
    name: 'ora_session',
    secret: process.env.SESSION_SECRET,
    store: new PrismaSessionStore(),
    resave: false,
    saveUninitialized: false, // no session (and no cookie) until someone signs in
    rolling: true, // stay signed in while active
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
)
app.use(passport.session())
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

// ---------- Closed by default ----------
// Every /api endpoint needs a signed-in user, EXCEPT this short list:
//   - signing up / in / out, and "who am I"
//   - /api/public/...: the client side of the booking flow. Clients book without an account
//     (name + phone), by design (docs/rules-and-flows.md, docs/flow-1.md). Their "manage my
//     booking" link uses a long secret token, so nobody can open someone else's booking.
const PUBLIC_ENDPOINTS = [
  ['POST', '/api/auth/register'],
  ['POST', '/api/auth/login'],
  ['POST', '/api/auth/logout'],
  ['GET', '/api/auth/me'],
]
app.use('/api', (req, res, next) => {
  const path = req.originalUrl.split('?')[0]
  const isPublic = path.startsWith('/api/public/') || PUBLIC_ENDPOINTS.some(([m, p]) => m === req.method && p === path)
  if (!isPublic && !req.user) throw new HttpError(401, 'Please sign in.')
  next()
})

// Each router says which roles may use it (requireRole inside the router files).
app.use('/api/auth', authRoutes)
app.use('/api/owner', ownerRoutes) // owner only
app.use('/api/staff', staffRoutes) // staff (and owner, who can also take clients)
app.use('/api/admin', adminRoutes) // platform admin only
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
