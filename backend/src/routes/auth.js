// Sign up (a new salon + its owner account), sign in, sign out, "who am I".
// Sign-in itself is done by Passport.js (see lib/auth.js).
import { Router } from 'express'
import { prisma } from '../db.js'
import { badRequest, email, HttpError, phone, text } from '../lib/http.js'
import { authenticateLocal, checkNewPassword, hashPassword, logIn, logOut, publicUser } from '../lib/auth.js'
import { uniqueSlug } from '../lib/slug.js'
import { readCategories } from '../lib/categories.js'
import { rateLimit } from '../lib/rateLimit.js'

const router = Router()
const TRIAL_DAYS = 14 // Flow 1 (onboarding), step 9

// Slow down people who try many passwords.
const authLimit = rateLimit({ max: 10, windowMs: 15 * 60 * 1000, message: 'Too many attempts. Try again in 15 minutes.' })

// Sign up: anyone can create a salon; they become its owner. (Admins exist only via seed data,
// and staff accounts are created by their salon's owner.)
router.post('/register', authLimit, async (req, res) => {
  const salonName = text(req.body.salonName, 'Salon name', { required: true, max: 80 })
  const ownerName = text(req.body.ownerName, 'Your name', { required: true, max: 80 })
  const ownerEmail = email(req.body.email, 'Email', { required: true })
  const salonPhone = phone(req.body.phone, 'Salon phone number')
  const city = text(req.body.city, 'City', { max: 60 })
  const categories = readCategories(req.body.categories, { required: true })
  const password = checkNewPassword(req.body.password)

  if (await prisma.user.findUnique({ where: { email: ownerEmail } })) {
    throw new HttpError(409, 'An account with this email already exists. Please sign in.')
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
        categories,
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

  await logIn(req, user)
  res.status(201).json({ user: publicUser(user) })
})

router.post('/login', authLimit, async (req, res) => {
  email(req.body.email, 'Email', { required: true }) // clear message for an empty or broken email
  if (!req.body.password) throw badRequest('Password is required.')
  const { user, info } = await authenticateLocal(req, res)
  if (!user) throw new HttpError(401, info?.message || 'Wrong email or password.')
  await logIn(req, user) // Passport starts a fresh session (new session id) on every sign-in
  res.json({ user: publicUser(user) })
})

router.post('/logout', async (req, res) => {
  if (req.user) await logOut(req)
  req.session?.destroy(() => {})
  res.clearCookie('ora_session')
  res.json({ ok: true })
})

router.get('/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null })
})

export default router
