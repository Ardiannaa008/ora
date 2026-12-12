// Everything the salon owner manages from the dashboard. All routes need an owner login,
// and every query is limited to the owner's own salon ("cannot access other salons' data").
import { Router } from 'express'
import multer from 'multer'
import { mkdirSync } from 'node:fs'
import { extname } from 'node:path'
import { prisma } from '../db.js'
import { checkNewPassword, hashPassword, requireRole } from '../lib/auth.js'
import {
  HttpError,
  badRequest,
  bool,
  dateString,
  email,
  hexColor,
  int,
  minutesOf,
  notFound,
  phone,
  text,
  timeOfDay,
} from '../lib/http.js'
import { checkSlug } from '../lib/slug.js'
import { readCategories } from '../lib/categories.js'
import { addDays, utcToZoned, zonedToUtc } from '../lib/time.js'
import {
  bookingInclude,
  bookingJson,
  createBooking,
  freeSlots,
  rescheduleBooking,
  setBookingStatus,
  timeBlockJson,
} from '../lib/booking.js'
import { UPLOADS_DIR } from '../paths.js'
import { AI_MODELS, aiEnabled, resetAiClient, testAiConnection } from '../lib/chatbot.js'
import { setEnvValue } from '../lib/envFile.js'
import { aiLimits, monthSpend } from '../lib/aiBudget.js'

const router = Router()
// Only the salon owner (rule 7). requireRole also sets req.salon, and every query below
// is limited to req.salon.id, so an owner can never see or change another salon's data.
router.use(requireRole('owner'))

// ---------- Salon: profile, branding, rules ----------

async function fullSalon(salonId) {
  return prisma.salon.findUnique({
    where: { id: salonId },
    include: {
      openingHours: { orderBy: { weekday: 'asc' } },
      services: { where: { active: true }, orderBy: { createdAt: 'asc' } },
      faqs: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
    },
  })
}

router.get('/salon', async (req, res) => {
  res.json({ salon: await fullSalon(req.salon.id) })
})

router.put('/salon', async (req, res) => {
  const b = req.body
  const data = {}
  if ('name' in b) data.name = text(b.name, 'Salon name', { required: true, max: 80 })
  if ('slug' in b) {
    const slug = checkSlug(text(b.slug, 'Link', { required: true, max: 40 }).toLowerCase())
    const taken = await prisma.salon.findFirst({ where: { slug, id: { not: req.salon.id } } })
    if (taken) throw badRequest('That link is already taken. Please choose another.')
    data.slug = slug
  }
  if ('phone' in b) data.phone = phone(b.phone, 'Salon phone number')
  if ('email' in b) data.email = email(b.email, 'Salon email')
  if ('address' in b) data.address = text(b.address, 'Address', { max: 160 })
  if ('city' in b) data.city = text(b.city, 'City', { max: 60 })
  if ('categories' in b) data.categories = readCategories(b.categories, { required: true })
  if ('description' in b) data.description = text(b.description, 'About the salon', { max: 600 })
  if ('instagram' in b) data.instagram = text(b.instagram, 'Instagram', { max: 60 })?.replace(/^@/, '') ?? null
  if ('primaryColor' in b) data.primaryColor = hexColor(b.primaryColor, 'Main colour')
  if ('accentColor' in b) data.accentColor = hexColor(b.accentColor, 'Button colour')
  if ('published' in b) data.published = bool(b.published)
  if ('chatbotEnabled' in b) data.chatbotEnabled = bool(b.chatbotEnabled)
  // Booking rules with the ranges from rules-and-flows.md
  if ('cancelWindowHours' in b) data.cancelWindowHours = int(b.cancelWindowHours, 'Free cancellation window', 2, 48)
  if ('bufferMinutes' in b) data.bufferMinutes = int(b.bufferMinutes, 'Buffer between bookings', 0, 30)
  if ('maxDaysAhead' in b) data.maxDaysAhead = int(b.maxDaysAhead, 'Booking up to (days ahead)', 1, 365)
  if ('minHoursAhead' in b) data.minHoursAhead = int(b.minHoursAhead, 'Book at least (hours ahead)', 0, 72)
  if ('maxUpcomingPerClient' in b) data.maxUpcomingPerClient = int(b.maxUpcomingPerClient, 'Upcoming bookings per client', 1, 10)
  if ('noShowLimit' in b) data.noShowLimit = int(b.noShowLimit, 'No-shows before online block', 1, 10)

  if (data.published) {
    const services = await prisma.service.count({ where: { salonId: req.salon.id, active: true } })
    if (!services) throw badRequest('Add at least one service before publishing your page.')
  }
  await prisma.salon.update({ where: { id: req.salon.id }, data })
  res.json({ salon: await fullSalon(req.salon.id) })
})

// Logo and cover photo uploads (stored in backend/uploads, served at /uploads/...)
mkdirSync(UPLOADS_DIR, { recursive: true })
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `${req.salon.id}-${req.params.kind}-${Date.now()}${extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB
  fileFilter: (req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)
    cb(ok ? null : badRequest('Please upload a PNG, JPG or WebP image.'), ok)
  },
})

router.post('/salon/images/:kind', (req, res, next) => {
  if (!['logo', 'cover'].includes(req.params.kind)) throw notFound()
  upload.single('file')(req, res, async (err) => {
    try {
      if (err) throw err.code === 'LIMIT_FILE_SIZE' ? badRequest('The image is too big (max 3 MB).') : err
      if (!req.file) throw badRequest('Please choose an image.')
      const url = `/uploads/${req.file.filename}`
      const field = req.params.kind === 'logo' ? 'logoUrl' : 'coverPhotoUrl'
      await prisma.salon.update({ where: { id: req.salon.id }, data: { [field]: url } })
      res.json({ salon: await fullSalon(req.salon.id) })
    } catch (e) {
      next(e)
    }
  })
})

router.delete('/salon/images/:kind', async (req, res) => {
  const field = req.params.kind === 'logo' ? 'logoUrl' : req.params.kind === 'cover' ? 'coverPhotoUrl' : null
  if (!field) throw notFound()
  await prisma.salon.update({ where: { id: req.salon.id }, data: { [field]: null } })
  res.json({ salon: await fullSalon(req.salon.id) })
})

// ---------- Opening hours ----------

// Body: { days: [{ weekday: 1, opensAt: "09:00", closesAt: "19:00" }, ...] }. Missing day = closed.
function readWeek(days, label) {
  if (!Array.isArray(days)) throw badRequest(`${label}: please send a list of days.`)
  return days.map((d) => {
    const weekday = int(d.weekday, 'Weekday', 0, 6)
    const from = timeOfDay(d.opensAt ?? d.startsAt, `${label} start`)
    const to = timeOfDay(d.closesAt ?? d.endsAt, `${label} end`)
    if (minutesOf(from) >= minutesOf(to)) throw badRequest(`${label}: the end must be after the start.`)
    return { weekday, from, to }
  })
}

router.put('/opening-hours', async (req, res) => {
  const week = readWeek(req.body.days, 'Opening hours')
  if (new Set(week.map((d) => d.weekday)).size !== week.length) throw badRequest('Each day can appear only once.')
  await prisma.$transaction([
    prisma.openingHours.deleteMany({ where: { salonId: req.salon.id } }),
    prisma.openingHours.createMany({
      data: week.map((d) => ({ salonId: req.salon.id, weekday: d.weekday, opensAt: d.from, closesAt: d.to })),
    }),
  ])
  res.json({ salon: await fullSalon(req.salon.id) })
})

// ---------- Services ----------

function readService(b) {
  const price = Number(String(b.price ?? '').replace(',', '.'))
  if (!Number.isFinite(price) || price < 0 || price > 10000) throw badRequest('Price must be a number, e.g. 15 or 12.50.')
  return {
    name: text(b.name, 'Service name', { required: true, max: 80 }),
    description: text(b.description, 'Description', { max: 300 }),
    priceCents: Math.round(price * 100),
    durationMinutes: int(b.durationMinutes, 'Duration (minutes)', 5, 600),
  }
}

router.post('/services', async (req, res) => {
  const service = await prisma.service.create({ data: { ...readService(req.body), salonId: req.salon.id } })
  // A brand-new salon: let the owner do the first service automatically, so slots show up right away.
  const staffCount = await prisma.staffService.count({ where: { service: { salonId: req.salon.id } } })
  if (staffCount === 0 || req.body.assignToMe !== false) {
    await prisma.staffService.upsert({
      where: { userId_serviceId: { userId: req.user.id, serviceId: service.id } },
      create: { userId: req.user.id, serviceId: service.id },
      update: {},
    })
  }
  res.status(201).json({ service })
})

async function ownService(req, id) {
  const service = await prisma.service.findFirst({ where: { id, salonId: req.salon.id, active: true } })
  if (!service) throw notFound('Service not found.')
  return service
}

router.put('/services/:id', async (req, res) => {
  await ownService(req, req.params.id)
  const service = await prisma.service.update({ where: { id: req.params.id }, data: readService(req.body) })
  res.json({ service })
})

// "Delete" hides the service: old bookings keep pointing to it.
router.delete('/services/:id', async (req, res) => {
  await ownService(req, req.params.id)
  await prisma.service.update({ where: { id: req.params.id }, data: { active: false } })
  res.json({ ok: true })
})

// ---------- Staff (including the owner, who can also take clients) ----------

const staffInclude = {
  services: { select: { serviceId: true } },
  workingHours: { orderBy: [{ weekday: 'asc' }, { startsAt: 'asc' }] },
}

const staffJson = (u) => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  role: u.role,
  email: u.email,
  canLogIn: Boolean(u.passwordHash),
  serviceIds: u.services.map((s) => s.serviceId),
  workingHours: u.workingHours.map((w) => ({ weekday: w.weekday, startsAt: w.startsAt, endsAt: w.endsAt })),
})

router.get('/staff', async (req, res) => {
  const staff = await prisma.user.findMany({
    where: { salonId: req.salon.id, active: true },
    include: staffInclude,
    orderBy: { createdAt: 'asc' },
  })
  res.json({ staff: staff.map(staffJson) })
})

async function saveStaffDetails(req, userId) {
  const serviceIds = Array.isArray(req.body.serviceIds) ? req.body.serviceIds.map(String) : []
  const valid = await prisma.service.findMany({ where: { id: { in: serviceIds }, salonId: req.salon.id, active: true } })
  const hours = readWeek(req.body.workingHours ?? [], 'Working hours')
  await prisma.$transaction([
    prisma.staffService.deleteMany({ where: { userId } }),
    prisma.staffService.createMany({ data: valid.map((s) => ({ userId, serviceId: s.id })) }),
    prisma.workingHours.deleteMany({ where: { userId } }),
    prisma.workingHours.createMany({ data: hours.map((h) => ({ userId, weekday: h.weekday, startsAt: h.from, endsAt: h.to })) }),
  ])
}

// Optional staff login: the owner gives a team member an email + password (Staff role:
// "see and manage their own calendar"). Leave both empty for staff who don't log in.
// Sending removeLogin: true takes the login away again.
async function loginFields(req, existing = null) {
  if (req.body.removeLogin) return { email: null, passwordHash: null }
  const loginEmail = email(req.body.email, 'Login email')
  const password = req.body.password ? checkNewPassword(req.body.password) : null
  if (!loginEmail) {
    if (password) throw badRequest('Add a login email for this password.')
    return {} // no change
  }
  const taken = await prisma.user.findFirst({ where: { email: loginEmail, ...(existing ? { id: { not: existing.id } } : {}) } })
  if (taken) throw new HttpError(409, 'Another account already uses this email.')
  if (!password && !existing?.passwordHash) throw badRequest('Choose a password (at least 8 characters) so they can log in.')
  return { email: loginEmail, ...(password ? { passwordHash: await hashPassword(password) } : {}) }
}

router.post('/staff', async (req, res) => {
  const name = text(req.body.name, 'Name', { required: true, max: 80 })
  const login = await loginFields(req)
  const user = await prisma.user.create({
    data: {
      salonId: req.salon.id,
      role: 'staff',
      name,
      phone: phone(req.body.phone, 'Phone', { required: false }),
      ...login,
    },
  })
  await saveStaffDetails(req, user.id)
  const saved = await prisma.user.findUnique({ where: { id: user.id }, include: staffInclude })
  res.status(201).json({ staff: staffJson(saved) })
})

async function ownStaff(req, id) {
  const user = await prisma.user.findFirst({ where: { id, salonId: req.salon.id, active: true } })
  if (!user) throw notFound('Staff member not found.')
  return user
}

router.put('/staff/:id', async (req, res) => {
  const existing = await ownStaff(req, req.params.id)
  // The owner's own email/password are not changed here (they sign in with them).
  const login = existing.role === 'owner' ? {} : await loginFields(req, existing)
  await prisma.user.update({
    where: { id: req.params.id },
    data: {
      name: text(req.body.name, 'Name', { required: true, max: 80 }),
      phone: phone(req.body.phone, 'Phone', { required: false }),
      ...login,
    },
  })
  await saveStaffDetails(req, req.params.id)
  const saved = await prisma.user.findUnique({ where: { id: req.params.id }, include: staffInclude })
  res.json({ staff: staffJson(saved) })
})

router.delete('/staff/:id', async (req, res) => {
  const user = await ownStaff(req, req.params.id)
  if (user.role === 'owner') throw badRequest("You can't remove the owner. Remove your services and hours instead.")
  const upcoming = await prisma.booking.count({
    where: { staffId: user.id, status: 'confirmed', startsAt: { gt: new Date() } },
  })
  if (upcoming) throw badRequest(`This person still has ${upcoming} upcoming bookings. Move or cancel them first.`)
  await prisma.user.update({ where: { id: user.id }, data: { active: false } })
  res.json({ ok: true })
})

// ---------- Time off (breaks, days off) ----------

router.get('/time-blocks', async (req, res) => {
  const blocks = await prisma.timeBlock.findMany({
    where: { user: { salonId: req.salon.id }, endsAt: { gt: new Date() } },
    include: { user: { select: { name: true } } },
    orderBy: { startsAt: 'asc' },
  })
  res.json({ timeBlocks: blocks.map((b) => timeBlockJson(b, req.salon.timezone)) })
})

router.post('/time-blocks', async (req, res) => {
  const tz = req.salon.timezone
  await ownStaff(req, String(req.body.userId))
  const startsAt = zonedToUtc(dateString(req.body.startDate, 'Start date'), timeOfDay(req.body.startTime, 'Start time'), tz)
  const endsAt = zonedToUtc(dateString(req.body.endDate, 'End date'), timeOfDay(req.body.endTime, 'End time'), tz)
  if (endsAt <= startsAt) throw badRequest('The end must be after the start.')
  const block = await prisma.timeBlock.create({
    data: { userId: String(req.body.userId), startsAt, endsAt, reason: text(req.body.reason, 'Reason', { max: 80 }) },
  })
  res.status(201).json({ timeBlock: block })
})

router.delete('/time-blocks/:id', async (req, res) => {
  const block = await prisma.timeBlock.findFirst({ where: { id: req.params.id, user: { salonId: req.salon.id } } })
  if (!block) throw notFound()
  await prisma.timeBlock.delete({ where: { id: block.id } })
  res.json({ ok: true })
})

// ---------- Bookings (the calendar) ----------

// GET /bookings?from=2026-12-01&days=7 (dates in salon time)
router.get('/bookings', async (req, res) => {
  const tz = req.salon.timezone
  const from = req.query.from ? dateString(req.query.from, 'From') : utcToZoned(new Date(), tz).date
  const days = req.query.days ? int(req.query.days, 'Days', 1, 62) : 7
  const bookings = await prisma.booking.findMany({
    where: {
      salonId: req.salon.id,
      startsAt: { gte: zonedToUtc(from, '00:00', tz), lt: zonedToUtc(addDays(from, days), '00:00', tz) },
    },
    include: bookingInclude,
    orderBy: { startsAt: 'asc' },
  })
  res.json({ from, days, bookings: bookings.map((b) => bookingJson(b, tz)) })
})

// Free slots, for adding a walk-in or phone booking.
router.get('/slots', async (req, res) => {
  const service = await ownService(req, String(req.query.serviceId))
  const staffId = req.query.staffId ? String(req.query.staffId) : null
  const slots = await freeSlots(req.salon, service, dateString(req.query.date, 'Date'), staffId, { ignoreLimits: true })
  res.json({ slots: slots.map((s) => ({ time: s.time, staffIds: s.staffIds })) })
})

// Walk-in or phone booking added by the owner (Staff role: "add a booking for a walk-in or phone client").
router.post('/bookings', async (req, res) => {
  const service = await ownService(req, String(req.body.serviceId))
  const source = req.body.source === 'phone' ? 'phone' : 'walk_in'
  const booking = await createBooking({
    salon: req.salon,
    service,
    dateStr: dateString(req.body.date, 'Date'),
    time: timeOfDay(req.body.time, 'Time'),
    staffId: req.body.staffId ? String(req.body.staffId) : null,
    client: {
      name: text(req.body.clientName, 'Client name', { required: true, max: 80 }),
      phone: phone(req.body.clientPhone, 'Client phone'),
      email: email(req.body.clientEmail, 'Client email'),
    },
    source,
    createdByUserId: req.user.id,
  })
  res.status(201).json({ booking: bookingJson(booking, req.salon.timezone) })
})

async function ownBooking(req, id) {
  const booking = await prisma.booking.findFirst({ where: { id, salonId: req.salon.id }, include: bookingInclude })
  if (!booking) throw notFound('Booking not found.')
  return booking
}

// Mark done / no-show / cancelled. Rule 5: count no-shows and block online booking at the limit.
router.patch('/bookings/:id', async (req, res) => {
  const booking = await ownBooking(req, req.params.id)
  await setBookingStatus(req.salon, booking, String(req.body.status))
  res.json({ booking: bookingJson(await ownBooking(req, booking.id), req.salon.timezone) })
})

router.post('/bookings/:id/reschedule', async (req, res) => {
  const booking = await ownBooking(req, req.params.id)
  if (booking.status !== 'confirmed') throw badRequest('Only confirmed bookings can be moved.')
  await rescheduleBooking({
    salon: req.salon,
    booking,
    dateStr: dateString(req.body.date, 'Date'),
    time: timeOfDay(req.body.time, 'Time'),
    staffId: req.body.staffId ? String(req.body.staffId) : null,
    byOwner: true,
  })
  res.json({ booking: bookingJson(await ownBooking(req, booking.id), req.salon.timezone) })
})

// ---------- Clients (rule 12: the salon owns its list and can export it) ----------

router.get('/clients', async (req, res) => {
  const clients = await prisma.client.findMany({
    where: { salonId: req.salon.id },
    include: { _count: { select: { bookings: true } } },
    orderBy: { name: 'asc' },
  })
  res.json({
    clients: clients.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      noShowCount: c.noShowCount,
      blockedOnline: c.blockedOnline,
      marketingConsent: c.marketingConsent,
      bookings: c._count.bookings,
    })),
  })
})

// Rule 5: "the owner can remove the block".
router.patch('/clients/:id', async (req, res) => {
  const client = await prisma.client.findFirst({ where: { id: req.params.id, salonId: req.salon.id } })
  if (!client) throw notFound('Client not found.')
  const data = {}
  if ('blockedOnline' in req.body) {
    data.blockedOnline = bool(req.body.blockedOnline)
    if (!data.blockedOnline) data.noShowCount = 0
  }
  if ('name' in req.body) data.name = text(req.body.name, 'Name', { required: true, max: 80 })
  await prisma.client.update({ where: { id: client.id }, data })
  res.json({ ok: true })
})

router.get('/clients/export.csv', async (req, res) => {
  const clients = await prisma.client.findMany({ where: { salonId: req.salon.id }, orderBy: { name: 'asc' } })
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows = [
    ['Name', 'Phone', 'Email', 'No-shows', 'Blocked online', 'Marketing consent', 'Client since'],
    ...clients.map((c) => [c.name, c.phone, c.email, c.noShowCount, c.blockedOnline ? 'yes' : 'no', c.marketingConsent ? 'yes' : 'no', c.createdAt.toISOString().slice(0, 10)]),
  ]
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${req.salon.slug}-clients.csv"`)
  // The invisible "byte order mark" (0xFEFF) makes Excel open ë, ç and Cyrillic correctly.
  res.send(String.fromCharCode(0xfeff) + rows.map((r) => r.map(cell).join(',')).join('\r\n'))
})

// ---------- FAQ (shown on the booking page and used by the chat box) ----------

// Tells the dashboard whether the chat box uses AI (an API key is set) or free answers.
router.get('/chat-status', (req, res) => {
  res.json({ mode: aiEnabled() ? 'ai' : 'free', model: aiEnabled() ? process.env.ANTHROPIC_MODEL || 'claude-opus-5-5' : null })
})

// ---------- AI settings: API key + model (ONLY on your own computer, for testing) ----------
// The API key is Ora's key (Ardiana's Anthropic account), billed to her. So these settings:
//   - work only while developing locally, from this computer (never on the public site),
//   - are saved in backend/.env (gitignored), never in the database,
//   - never send the key back to the browser (only its last 4 characters).

function aiSettingsAllowed(req) {
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip)
  return process.env.NODE_ENV !== 'production' && local
}

async function aiSettingsJson() {
  const key = process.env.ANTHROPIC_API_KEY || ''
  const limits = aiLimits()
  const spend = await monthSpend()
  return {
    available: true,
    hasKey: Boolean(key),
    keyHint: key ? `…${key.slice(-4)}` : null,
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
    models: AI_MODELS,
    ...limits,
    spend: {
      month: spend.month,
      costUsd: spend.costMicros / 1_000_000,
      aiAnswers: spend.requests,
      budgetReached: limits.budgetUsd <= 0 || spend.costMicros >= limits.budgetUsd * 1_000_000 * 0.999,
    },
  }
}

router.get('/ai-settings', async (req, res) => {
  if (!aiSettingsAllowed(req)) return res.json({ available: false })
  res.json(await aiSettingsJson())
})

router.put('/ai-settings', async (req, res) => {
  if (!aiSettingsAllowed(req)) throw new HttpError(403, 'AI settings can only be changed on the developer’s own computer.')
  if (req.body.removeKey) {
    setEnvValue('ANTHROPIC_API_KEY', '')
  } else if (req.body.apiKey) {
    const key = String(req.body.apiKey).trim()
    if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(key)) {
      throw badRequest('That doesn’t look like an Anthropic API key. It should start with "sk-ant-".')
    }
    setEnvValue('ANTHROPIC_API_KEY', key)
  }
  if (req.body.model) {
    if (!AI_MODELS.some((m) => m.id === req.body.model)) throw badRequest('Please choose one of the listed models.')
    setEnvValue('ANTHROPIC_MODEL', req.body.model)
  }
  // Monthly budget in dollars (0 = AI off) and the per-visitor / per-salon limits.
  if ('budgetUsd' in req.body) {
    const budget = Number(String(req.body.budgetUsd).replace(',', '.'))
    if (!Number.isFinite(budget) || budget < 0 || budget > 1000) throw badRequest('Monthly budget must be between 0 and 1000 dollars.')
    setEnvValue('AI_MONTHLY_BUDGET_USD', String(Math.round(budget * 100) / 100))
  }
  if ('perVisitorHour' in req.body) setEnvValue('AI_LIMIT_PER_VISITOR_HOUR', String(int(req.body.perVisitorHour, 'AI answers per visitor per hour', 1, 1000)))
  if ('perVisitorDay' in req.body) setEnvValue('AI_LIMIT_PER_VISITOR_DAY', String(int(req.body.perVisitorDay, 'AI answers per visitor per day', 1, 10000)))
  if ('perSalonDay' in req.body) setEnvValue('AI_LIMIT_PER_SALON_DAY', String(int(req.body.perSalonDay, 'AI answers per salon per day', 1, 100000)))
  resetAiClient()
  res.json(await aiSettingsJson())
})

// Checks the key and model for free (no chat message is sent).
router.post('/ai-settings/test', async (req, res) => {
  if (!aiSettingsAllowed(req)) throw new HttpError(403, 'AI settings can only be tested on the developer’s own computer.')
  res.json(await testAiConnection())
})

router.post('/faqs', async (req, res) => {
  const count = await prisma.faq.count({ where: { salonId: req.salon.id } })
  if (count >= 30) throw badRequest('You can have up to 30 questions.')
  const faq = await prisma.faq.create({
    data: {
      salonId: req.salon.id,
      question: text(req.body.question, 'Question', { required: true, max: 200 }),
      answer: text(req.body.answer, 'Answer', { required: true, max: 800 }),
      sortOrder: count,
    },
  })
  res.status(201).json({ faq })
})

router.put('/faqs/:id', async (req, res) => {
  const faq = await prisma.faq.findFirst({ where: { id: req.params.id, salonId: req.salon.id } })
  if (!faq) throw notFound()
  const updated = await prisma.faq.update({
    where: { id: faq.id },
    data: {
      question: text(req.body.question, 'Question', { required: true, max: 200 }),
      answer: text(req.body.answer, 'Answer', { required: true, max: 800 }),
    },
  })
  res.json({ faq: updated })
})

router.delete('/faqs/:id', async (req, res) => {
  const faq = await prisma.faq.findFirst({ where: { id: req.params.id, salonId: req.salon.id } })
  if (!faq) throw notFound()
  await prisma.faq.delete({ where: { id: faq.id } })
  res.json({ ok: true })
})

export default router
