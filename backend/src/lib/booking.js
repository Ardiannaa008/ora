// Free time slots and creating bookings. This is where most business rules live:
//   rule 2  - a staff member is never double-booked
//   rule 3  - book at most maxDaysAhead days ahead and at least minHoursAhead hours ahead
//   rule 4  - every booking blocks the service duration + the salon's buffer
//   rule 5  - clients blocked after too many no-shows can't book online
//   rule 6  - at most maxUpcomingPerClient upcoming bookings per client
//   rule 8  - one phone number = one client per salon
import { randomBytes } from 'node:crypto'
import { prisma } from '../db.js'
import { badRequest, HttpError, hhmmOf, minutesOf } from './http.js'
import { addDays, todayIn, utcToZoned, weekdayOf, zonedToUtc } from './time.js'

const SLOT_STEP_MINUTES = 15
const ACTIVE_STATUSES = ['confirmed', 'done'] // cancelled and no-show bookings free their slot

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd

// Staff who can do this service (or one specific staff member), with what we need for one day.
async function staffForDay(salon, serviceId, staffId, dayStart, dayEnd) {
  return prisma.user.findMany({
    where: {
      salonId: salon.id,
      active: true,
      ...(staffId ? { id: staffId } : {}),
      services: { some: { serviceId } },
    },
    include: {
      workingHours: true,
      timeBlocks: { where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } } },
      bookings: {
        where: { status: { in: ACTIVE_STATUSES }, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
        select: { id: true, startsAt: true, endsAt: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  })
}

/**
 * Free start times on one day.
 * Returns [{ time: "10:15", startsAt: Date, staffIds: [...] }].
 * options.ignoreLimits: the owner adding a walk-in may book "too soon" (rule 3 is for online bookings).
 * options.excludeBookingId: when rescheduling, the booking's own old slot doesn't count as taken.
 */
export async function freeSlots(salon, service, dateStr, staffId = null, options = {}) {
  const { ignoreLimits = false, excludeBookingId = null, now = new Date() } = options
  const tz = salon.timezone
  const today = todayIn(tz, now)
  if (!ignoreLimits && (dateStr < today || dateStr > addDays(today, salon.maxDaysAhead))) return []

  const weekday = weekdayOf(dateStr)
  const opening = await prisma.openingHours.findFirst({ where: { salonId: salon.id, weekday } })
  if (!opening) return [] // closed that day

  const dayStart = zonedToUtc(dateStr, '00:00', tz)
  const dayEnd = zonedToUtc(addDays(dateStr, 1), '00:00', tz)
  const staff = await staffForDay(salon, service.id, staffId, dayStart, dayEnd)
  const earliest = ignoreLimits ? now : new Date(now.getTime() + salon.minHoursAhead * 60 * 60 * 1000)
  const blockMinutes = service.durationMinutes + salon.bufferMinutes

  const slots = new Map() // "10:15" -> slot
  for (const person of staff) {
    const busy = [
      ...person.bookings.filter((b) => b.id !== excludeBookingId).map((b) => [b.startsAt, b.endsAt]),
      ...person.timeBlocks.map((t) => [t.startsAt, t.endsAt]),
    ]
    for (const shift of person.workingHours.filter((w) => w.weekday === weekday)) {
      // The staff member's shift, limited to the salon's opening hours.
      const from = Math.max(minutesOf(shift.startsAt), minutesOf(opening.opensAt))
      const until = Math.min(minutesOf(shift.endsAt), minutesOf(opening.closesAt))
      const firstStart = Math.ceil(from / SLOT_STEP_MINUTES) * SLOT_STEP_MINUTES
      for (let m = firstStart; m + service.durationMinutes <= until; m += SLOT_STEP_MINUTES) {
        const time = hhmmOf(m)
        const start = zonedToUtc(dateStr, time, tz)
        const end = new Date(start.getTime() + blockMinutes * 60000)
        if (start < earliest) continue
        if (busy.some(([bStart, bEnd]) => overlaps(start, end, bStart, bEnd))) continue
        const slot = slots.get(time) ?? { time, startsAt: start, staffIds: [] }
        if (!slot.staffIds.includes(person.id)) slot.staffIds.push(person.id)
        slots.set(time, slot)
      }
    }
  }
  return [...slots.values()].sort((a, b) => a.startsAt - b.startsAt)
}

// Finds or creates the client for this phone number at this salon (rule 8).
async function findOrCreateClient(tx, salonId, { name, phone, email, marketingConsent }) {
  const existing = await tx.client.findUnique({ where: { salonId_phone: { salonId, phone } } })
  if (existing) {
    const updates = {}
    if (email && !existing.email) updates.email = email
    if (marketingConsent && !existing.marketingConsent) updates.marketingConsent = true
    return Object.keys(updates).length ? tx.client.update({ where: { id: existing.id }, data: updates }) : existing
  }
  return tx.client.create({ data: { salonId, name, phone, email, marketingConsent: Boolean(marketingConsent) } })
}

/**
 * Creates a booking after checking every rule again, inside one transaction,
 * so two people clicking the same slot at the same time can't both get it (rule 2).
 * source: "online" (client on the booking page) or "walk_in" / "phone" (added by the owner).
 */
// Clear messages for rule 3 before looking for a free slot (otherwise the client would only hear
// "that time is not free"). Online bookings: at most maxDaysAhead days and at least minHoursAhead
// hours ahead. The salon itself (owner/staff) may book sooner, but never in the past.
function assertBookableTime(salon, dateStr, time, online) {
  const start = zonedToUtc(dateStr, time, salon.timezone)
  const now = new Date()
  if (start < now) throw badRequest('That time is in the past. Please choose a later time.')
  if (!online) return
  const lastDay = addDays(todayIn(salon.timezone, now), salon.maxDaysAhead)
  if (dateStr > lastDay) throw badRequest(`You can book at most ${salon.maxDaysAhead} days ahead.`)
  if (start < new Date(now.getTime() + salon.minHoursAhead * 3600000)) {
    const h = salon.minHoursAhead
    throw badRequest(`Please book at least ${h} hour${h === 1 ? '' : 's'} ahead, or call the salon.`)
  }
}

const NOT_FREE = 'Sorry, that time was just taken or is not available. Please choose another one.'

export async function createBooking({ salon, service, dateStr, time, staffId, client, source, createdByUserId = null }) {
  const isOnline = source === 'online'
  assertBookableTime(salon, dateStr, time, isOnline)
  const slots = await freeSlots(salon, service, dateStr, staffId, { ignoreLimits: !isOnline })
  const slot = slots.find((s) => s.time === time)
  if (!slot) throw new HttpError(409, NOT_FREE)
  const chosenStaffId = staffId ?? slot.staffIds[0] // "anyone available" -> first free person

  const startsAt = slot.startsAt
  const endsAt = new Date(startsAt.getTime() + (service.durationMinutes + salon.bufferMinutes) * 60000)

  return prisma.$transaction(async (tx) => {
    const c = await findOrCreateClient(tx, salon.id, client)
    if (isOnline) {
      if (c.blockedOnline) {
        throw new HttpError(403, `Online booking isn't available for this number. Please call the salon: ${salon.phone}`)
      }
      const upcoming = await tx.booking.count({
        where: { clientId: c.id, status: 'confirmed', startsAt: { gt: new Date() } },
      })
      if (upcoming >= salon.maxUpcomingPerClient) {
        throw badRequest(`You already have ${upcoming} upcoming bookings here. Please call the salon to book more.`)
      }
    }
    // Final double-booking check, inside the transaction (rule 2).
    const clash = await tx.booking.findFirst({
      where: { staffId: chosenStaffId, status: { in: ACTIVE_STATUSES }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
    })
    if (clash) throw new HttpError(409, 'Sorry, that time was just taken. Please choose another one.')

    return tx.booking.create({
      data: {
        salonId: salon.id,
        clientId: c.id,
        staffId: chosenStaffId,
        serviceId: service.id,
        startsAt,
        endsAt,
        source,
        priceCents: service.priceCents,
        durationMinutes: service.durationMinutes,
        manageToken: randomBytes(24).toString('base64url'),
        createdByUserId,
      },
      include: { service: true, staff: { select: { id: true, name: true } }, client: true },
    })
  })
}

// Moves a booking to a new free time (same service). Used by clients (Flow 3) and the owner.
export async function rescheduleBooking({ salon, booking, dateStr, time, staffId = null, byOwner = false }) {
  const service = await prisma.service.findUnique({ where: { id: booking.serviceId } })
  assertBookableTime(salon, dateStr, time, !byOwner)
  const slots = await freeSlots(salon, service, dateStr, staffId, {
    ignoreLimits: byOwner,
    excludeBookingId: booking.id,
  })
  const slot = slots.find((s) => s.time === time)
  if (!slot) throw new HttpError(409, NOT_FREE)
  const newStaffId = staffId ?? (slot.staffIds.includes(booking.staffId) ? booking.staffId : slot.staffIds[0])
  const startsAt = slot.startsAt
  const endsAt = new Date(startsAt.getTime() + (booking.durationMinutes + salon.bufferMinutes) * 60000)

  return prisma.$transaction(async (tx) => {
    const clash = await tx.booking.findFirst({
      where: {
        id: { not: booking.id },
        staffId: newStaffId,
        status: { in: ACTIVE_STATUSES },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    })
    if (clash) throw new HttpError(409, 'Sorry, that time was just taken. Please choose another one.')
    return tx.booking.update({
      where: { id: booking.id },
      // A new time means reminders must be sent again.
      data: { startsAt, endsAt, staffId: newStaffId, reminder24hSentAt: null, reminder2hSentAt: null },
    })
  })
}

// Rule 11: a salon unpaid for 14 days (status "paused" or "suspended") can't take online bookings.
export function onlineBookingOpen(salon) {
  return salon.published && !salon.deletedAt && !['paused', 'suspended'].includes(salon.subscriptionStatus)
}

// ---------- Shared by the owner calendar and the staff calendar ----------

export const bookingInclude = { service: true, staff: { select: { id: true, name: true } }, client: true }

export const bookingJson = (b, tz) => ({
  id: b.id,
  status: b.status,
  source: b.source,
  start: utcToZoned(b.startsAt, tz),
  end: utcToZoned(new Date(b.startsAt.getTime() + b.durationMinutes * 60000), tz),
  durationMinutes: b.durationMinutes,
  priceCents: b.priceCents,
  service: { id: b.service.id, name: b.service.name },
  staff: { id: b.staff.id, name: b.staff.name },
  client: { id: b.client.id, name: b.client.name, phone: b.client.phone, noShowCount: b.client.noShowCount },
})

export const BOOKING_STATUSES = ['confirmed', 'done', 'no_show', 'cancelled']

/**
 * Marks a booking done / no-show / cancelled (or back to confirmed).
 * Rule 5: no-shows are counted per client, and at the salon's limit the client can't book online.
 */
export async function setBookingStatus(salon, booking, status) {
  if (!BOOKING_STATUSES.includes(status)) throw badRequest('Unknown status. Use confirmed, done, no_show or cancelled.')
  if (status === booking.status) return
  await prisma.$transaction(async (tx) => {
    await tx.booking.update({
      where: { id: booking.id },
      data: { status, cancelledAt: status === 'cancelled' ? new Date() : null },
    })
    const change = (status === 'no_show' ? 1 : 0) - (booking.status === 'no_show' ? 1 : 0)
    if (change) {
      const client = await tx.client.update({
        where: { id: booking.clientId },
        data: { noShowCount: { increment: change } },
      })
      if (change > 0 && client.noShowCount >= salon.noShowLimit) {
        await tx.client.update({ where: { id: client.id }, data: { blockedOnline: true } })
      }
    }
  })
}

export const timeBlockJson = (b, tz) => ({
  id: b.id,
  userId: b.userId,
  staffName: b.user?.name,
  reason: b.reason,
  start: utcToZoned(b.startsAt, tz),
  end: utcToZoned(b.endsAt, tz),
})
