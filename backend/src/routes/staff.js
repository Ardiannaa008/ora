// The staff member's own calendar (rules-and-flows.md, Staff role):
//   can: see their OWN calendar, add a walk-in/phone booking, mark done / no-show, block their own time
//   cannot: change prices or services, see revenue, touch other staff's bookings, edit salon settings
// Every query below filters by req.user.id (and req.salon.id), so changing an id in the address
// can never show someone else's bookings: it simply answers 404.
// The owner may use these endpoints too (owners can also take clients).
import { Router } from 'express'
import { prisma } from '../db.js'
import { requireRole } from '../lib/auth.js'
import { badRequest, dateString, email, int, notFound, phone, text, timeOfDay } from '../lib/http.js'
import { addDays, utcToZoned, zonedToUtc } from '../lib/time.js'
import { bookingInclude, bookingJson, createBooking, freeSlots, setBookingStatus, timeBlockJson } from '../lib/booking.js'

const router = Router()
router.use(requireRole('staff', 'owner'))

router.get('/me', (req, res) => {
  res.json({ name: req.user.name, role: req.user.role, salon: { name: req.salon.name, slug: req.salon.slug } })
})

// The services this person does (for the walk-in form).
router.get('/services', async (req, res) => {
  const services = await prisma.service.findMany({
    where: { salonId: req.salon.id, active: true, staff: { some: { userId: req.user.id } } },
    orderBy: { createdAt: 'asc' },
  })
  res.json({ services: services.map((s) => ({ id: s.id, name: s.name, priceCents: s.priceCents, durationMinutes: s.durationMinutes })) })
})

// GET /api/staff/bookings?from=2026-12-14&days=1: only MY bookings.
router.get('/bookings', async (req, res) => {
  const tz = req.salon.timezone
  const from = req.query.from ? dateString(req.query.from, 'From') : utcToZoned(new Date(), tz).date
  const days = req.query.days ? int(req.query.days, 'Days', 1, 31) : 1
  const bookings = await prisma.booking.findMany({
    where: {
      salonId: req.salon.id,
      staffId: req.user.id,
      startsAt: { gte: zonedToUtc(from, '00:00', tz), lt: zonedToUtc(addDays(from, days), '00:00', tz) },
    },
    include: bookingInclude,
    orderBy: { startsAt: 'asc' },
  })
  res.json({ from, days, bookings: bookings.map((b) => bookingJson(b, tz)) })
})

async function myService(req, id) {
  const service = await prisma.service.findFirst({
    where: { id: String(id), salonId: req.salon.id, active: true, staff: { some: { userId: req.user.id } } },
  })
  if (!service) throw badRequest("Please choose one of the services you do.")
  return service
}

// Free times in MY calendar (for a walk-in or phone booking).
router.get('/slots', async (req, res) => {
  const service = await myService(req, req.query.serviceId)
  const slots = await freeSlots(req.salon, service, dateString(req.query.date, 'Date'), req.user.id, { ignoreLimits: true })
  res.json({ slots: slots.map((s) => ({ time: s.time })) })
})

// Add a walk-in or phone client to MY calendar. The same rules as online booking apply,
// above all: the slot can't be double-booked (rule 2).
router.post('/bookings', async (req, res) => {
  const service = await myService(req, req.body.serviceId)
  const booking = await createBooking({
    salon: req.salon,
    service,
    dateStr: dateString(req.body.date, 'Date'),
    time: timeOfDay(req.body.time, 'Time'),
    staffId: req.user.id,
    client: {
      name: text(req.body.clientName, 'Client name', { required: true, max: 80 }),
      phone: phone(req.body.clientPhone, 'Client phone'),
      email: email(req.body.clientEmail, 'Client email'),
    },
    source: req.body.source === 'phone' ? 'phone' : 'walk_in',
    createdByUserId: req.user.id,
  })
  res.status(201).json({ booking: bookingJson(booking, req.salon.timezone) })
})

async function myBooking(req, id) {
  const booking = await prisma.booking.findFirst({
    where: { id: String(id), salonId: req.salon.id, staffId: req.user.id },
    include: bookingInclude,
  })
  if (!booking) throw notFound('Booking not found.')
  return booking
}

// Mark MY booking done / no-show / cancelled (rule 5 counts no-shows).
router.patch('/bookings/:id', async (req, res) => {
  const booking = await myBooking(req, req.params.id)
  await setBookingStatus(req.salon, booking, String(req.body.status))
  res.json({ booking: bookingJson(await myBooking(req, booking.id), req.salon.timezone) })
})

// ---------- My time off ----------

router.get('/time-blocks', async (req, res) => {
  const blocks = await prisma.timeBlock.findMany({
    where: { userId: req.user.id, endsAt: { gt: new Date() } },
    orderBy: { startsAt: 'asc' },
  })
  res.json({ timeBlocks: blocks.map((b) => timeBlockJson(b, req.salon.timezone)) })
})

router.post('/time-blocks', async (req, res) => {
  const tz = req.salon.timezone
  const startsAt = zonedToUtc(dateString(req.body.startDate, 'Start date'), timeOfDay(req.body.startTime, 'Start time'), tz)
  const endsAt = zonedToUtc(dateString(req.body.endDate, 'End date'), timeOfDay(req.body.endTime, 'End time'), tz)
  if (endsAt <= startsAt) throw badRequest('The end must be after the start.')
  const block = await prisma.timeBlock.create({
    data: { userId: req.user.id, startsAt, endsAt, reason: text(req.body.reason, 'Reason', { max: 80 }) },
  })
  res.status(201).json({ timeBlock: timeBlockJson(block, tz) })
})

router.delete('/time-blocks/:id', async (req, res) => {
  const block = await prisma.timeBlock.findFirst({ where: { id: req.params.id, userId: req.user.id } })
  if (!block) throw notFound('Time off not found.')
  await prisma.timeBlock.delete({ where: { id: block.id } })
  res.json({ ok: true })
})

export default router
