// Register a salon (creates the salon + its owner account), log in, log out, "who am I".
import { Router } from 'express'
import { prisma } from '../db.js'
import { badRequest, email, HttpError, phone, text } from '../lib/http.js'
import {
  checkPassword,
  clearSessionCookie,
  currentUser,
  hashPassword,
  publicUser,
  setSessionCookie,
} from '../lib/auth.js'
import { uniqueSlug } from '../lib/slug.js'
import { rateLimit } from '../lib/rateLimit.js'

const router = Router()
const TRIAL_DAYS = 14 // Flow 1, step 9

// Slow down people who try many passwords.
const authLimit = rateLimit({ max: 10, windowMs: 15 * 60 * 1000, message: 'Too many attempts. Try again in 15 minutes.' })

router.post('/register', authLimit, async (req, res) => {
  const salonName = text(req.body.salonName, 'Salon name', { required: true, max: 80 })
  const ownerName = text(req.body.ownerName, 'Your name', { required: true, max: 80 })
  const ownerEmail = email(req.body.email, 'Email', { required: true })
  const salonPhone = phone(req.body.phone, 'Salon phone number')
  const city = text(req.body.city, 'City', { max: 60 })
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  if (password.length < 8) throw badRequest('Password must be at least 8 characters.')

  if (await prisma.user.findUnique({ where: { email: ownerEmail } })) {
    throw badRequest('An account with this email already exists. Please log in.')
  }

  const slug = await uniqueSlug(salonName)
  const passwordHash = await hashPassword(password)

  // Default week: Monday–Saturday 09:00–19:00, closed Sunday. The owner changes it in the dashboard.
  const defaultWeek = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: '09:00', closesAt: '19:00' }))

  const user = await prisma.$transaction(async (tx) => {
    const salon = await tx.salon.create({
      data: {
        name: salonName,
        slug,
        phone: salonPhone,
        city,
        email: ownerEmail,
        primaryColor: '#3D1E4F',
        accentColor: '#FF6B5B',
        trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        openingHours: { create: defaultWeek },
      },
    })
    // The owner can also take clients, so they get working hours too.
    return tx.user.create({
      data: {
        salon: { connect: { id: salon.id } },
        name: ownerName,
        email: ownerEmail,
        passwordHash,
        role: 'owner',
        workingHours: { create: defaultWeek.map(({ weekday }) => ({ weekday, startsAt: '09:00', endsAt: '19:00' })) },
      },
      include: { salon: true },
    })
  })

  setSessionCookie(res, user)
  res.status(201).json({ user: publicUser(user), salon: { id: user.salon.id, slug: user.salon.slug, name: user.salon.name } })
})

router.post('/login', authLimit, async (req, res) => {
  const loginEmail = email(req.body.email, 'Email', { required: true })
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  const user = await prisma.user.findUnique({ where: { email: loginEmail }, include: { salon: true } })
  // Same message for "no such email" and "wrong password", so nobody can find out who has an account.
  if (!user?.passwordHash || !user.active || !(await checkPassword(password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password.')
  }
  setSessionCookie(res, user)
  res.json({ user: publicUser(user), salon: user.salon && { id: user.salon.id, slug: user.salon.slug, name: user.salon.name } })
})

router.post('/logout', (req, res) => {
  clearSessionCookie(res)
  res.json({ ok: true })
})

router.get('/me', async (req, res) => {
  const user = await currentUser(req)
  if (!user) return res.json({ user: null })
  res.json({ user: publicUser(user), salon: user.salon && { id: user.salon.id, slug: user.salon.slug, name: user.salon.name } })
})

export default router
