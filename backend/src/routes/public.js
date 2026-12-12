// The salon's public booking page and the client's "manage my booking" link.
// No login: clients book with name + phone only (rules-and-flows.md, Flow 2 and 3).
import { Router } from 'express'
import { prisma } from '../db.js'
import { badRequest, bool, dateString, email, HttpError, notFound, phone, text, timeOfDay } from '../lib/http.js'
import { createBooking, freeSlots, onlineBookingOpen, rescheduleBooking } from '../lib/booking.js'
import { rateLimit } from '../lib/rateLimit.js'
import { utcToZoned } from '../lib/time.js'

const router = Router()

// Finds a salon by its link. Unpublished pages are visible only to their own owner (preview).
async function salonBySlug(req, slug) {
  const salon = await prisma.salon.findUnique({ where: { slug: String(slug).toLowerCase() } })
  if (!salon || salon.deletedAt) throw notFound('This salon page does not exist.')
  if (!salon.published) {
    if (req.user?.salonId !== salon.id) throw notFound('This salon page is not published yet.')
  }
  return salon
}

router.get('/salons/:slug', async (req, res) => {
  const salon = await salonBySlug(req, req.params.slug)
  const [services, staff, openingHours, faqs] = await Promise.all([
    prisma.service.findMany({ where: { salonId: salon.id, active: true }, orderBy: { createdAt: 'asc' } }),
    prisma.user.findMany({
      where: { salonId: salon.id, active: true, services: { some: {} } },
      select: { id: true, name: true, services: { select: { serviceId: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.openingHours.findMany({ where: { salonId: salon.id }, orderBy: { weekday: 'asc' } }),
    prisma.faq.findMany({ where: { salonId: salon.id }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
  ])
  res.json({
    salon: {
      name: salon.name,
      slug: salon.slug,
      description: salon.description,
      categories: salon.categories,
      address: salon.address,
      city: salon.city,
      phone: salon.phone,
      instagram: salon.instagram,
      logoUrl: salon.logoUrl,
      coverPhotoUrl: salon.coverPhotoUrl,
      primaryColor: salon.primaryColor,
      accentColor: salon.accentColor,
      cancelWindowHours: salon.cancelWindowHours,
      maxDaysAhead: salon.maxDaysAhead,
      chatbotEnabled: salon.chatbotEnabled,
      published: salon.published,
      bookingOpen: onlineBookingOpen(salon),
      // Rule 11: shown instead of the booking form when the subscription is paused.
      paused: ['paused', 'suspended'].includes(salon.subscriptionStatus),
    },
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      priceCents: s.priceCents,
      durationMinutes: s.durationMinutes,
    })),
    staff: staff.map((u) => ({ id: u.id, name: u.name, serviceIds: u.services.map((s) => s.serviceId) })),
    openingHours: openingHours.map((h) => ({ weekday: h.weekday, opensAt: h.opensAt, closesAt: h.closesAt })),
    faqs: faqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer })),
  })
})

async function activeService(salon, serviceId) {
  const service = await prisma.service.findFirst({ where: { id: String(serviceId), salonId: salon.id, active: true } })
  if (!service) throw badRequest('Please choose a service.')
  return service
}

// Flow 2, step 4: only free time slots.
router.get('/salons/:slug/slots', async (req, res) => {
  const salon = await salonBySlug(req, req.params.slug)
  if (!onlineBookingOpen(salon) && salon.published) return res.json({ slots: [] })
  const service = await activeService(salon, req.query.serviceId)
  const staffId = req.query.staffId && req.query.staffId !== 'any' ? String(req.query.staffId) : null
  const slots = await freeSlots(salon, service, dateString(req.query.date, 'Date'), staffId)
  res.json({ slots: slots.map((s) => ({ time: s.time })) })
})

// Booking spam protection: 10 booking attempts per hour per visitor (BOOKING_LIMIT_PER_HOUR in .env).
const bookingLimit = rateLimit({ max: Number(process.env.BOOKING_LIMIT_PER_HOUR) || 10, windowMs: 60 * 60 * 1000, message: 'Too many booking attempts. Please call the salon.' })

router.post('/salons/:slug/bookings', bookingLimit, async (req, res) => {
  const salon = await salonBySlug(req, req.params.slug)
  if (!salon.published) throw badRequest('This page is a preview. Publish it in the dashboard to take bookings.')
  if (!onlineBookingOpen(salon)) throw new HttpError(403, `Online booking is paused. Please call us: ${salon.phone}`)
  const service = await activeService(salon, req.body.serviceId)
  const booking = await createBooking({
    salon,
    service,
    dateStr: dateString(req.body.date, 'Date'),
    time: timeOfDay(req.body.time, 'Time'),
    staffId: req.body.staffId && req.body.staffId !== 'any' ? String(req.body.staffId) : null,
    client: {
      name: text(req.body.name, 'Your name', { required: true, max: 80 }),
      phone: phone(req.body.phone, 'Phone number'),
      email: email(req.body.email, 'Email'),
      marketingConsent: bool(req.body.marketingConsent), // rule 13: a separate, unticked box
    },
    source: 'online',
  })
  res.status(201).json({ booking: manageJson(booking, salon), manageToken: booking.manageToken })
})

// ---------- Manage my booking (Flow 3) ----------

function canChangeOnline(booking, salon) {
  const hoursLeft = (booking.startsAt.getTime() - Date.now()) / 3600000
  return booking.status === 'confirmed' && hoursLeft > salon.cancelWindowHours
}

function manageJson(booking, salon) {
  return {
    status: booking.status,
    start: utcToZoned(booking.startsAt, salon.timezone),
    durationMinutes: booking.durationMinutes,
    priceCents: booking.priceCents,
    service: { id: booking.service.id, name: booking.service.name },
    staff: { id: booking.staff.id, name: booking.staff.name },
    clientName: booking.client.name,
    canChange: canChangeOnline(booking, salon),
  }
}

async function bookingByToken(token) {
  const booking = await prisma.booking.findUnique({
    where: { manageToken: String(token) },
    include: { salon: true, service: true, staff: { select: { id: true, name: true } }, client: true },
  })
  if (!booking) throw notFound('This booking link is not valid.')
  return booking
}

const salonContact = (s) => ({
  name: s.name,
  slug: s.slug,
  phone: s.phone,
  logoUrl: s.logoUrl,
  primaryColor: s.primaryColor,
  accentColor: s.accentColor,
  cancelWindowHours: s.cancelWindowHours,
})

router.get('/bookings/:token', async (req, res) => {
  const booking = await bookingByToken(req.params.token)
  res.json({ booking: manageJson(booking, booking.salon), salon: salonContact(booking.salon) })
})

// Rule 1: free cancel/reschedule only until cancelWindowHours before; after that, call the salon.
function assertCanChange(booking) {
  if (!canChangeOnline(booking, booking.salon)) {
    throw new HttpError(
      403,
      `Changes are only possible online until ${booking.salon.cancelWindowHours} hours before. Please call the salon: ${booking.salon.phone}`,
    )
  }
}

router.post('/bookings/:token/cancel', async (req, res) => {
  const booking = await bookingByToken(req.params.token)
  assertCanChange(booking)
  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: { status: 'cancelled', cancelledAt: new Date() },
    include: { service: true, staff: { select: { id: true, name: true } }, client: true },
  })
  res.json({ booking: manageJson(updated, booking.salon), salon: salonContact(booking.salon) })
})

router.get('/bookings/:token/slots', async (req, res) => {
  const booking = await bookingByToken(req.params.token)
  assertCanChange(booking)
  const slots = await freeSlots(booking.salon, booking.service, dateString(req.query.date, 'Date'), null, {
    excludeBookingId: booking.id,
  })
  res.json({ slots: slots.map((s) => ({ time: s.time })) })
})

router.post('/bookings/:token/reschedule', async (req, res) => {
  const booking = await bookingByToken(req.params.token)
  assertCanChange(booking)
  await rescheduleBooking({
    salon: booking.salon,
    booking,
    dateStr: dateString(req.body.date, 'Date'),
    time: timeOfDay(req.body.time, 'Time'),
  })
  const updated = await bookingByToken(req.params.token)
  res.json({ booking: manageJson(updated, updated.salon), salon: salonContact(updated.salon) })
})

export { salonBySlug }
export default router
