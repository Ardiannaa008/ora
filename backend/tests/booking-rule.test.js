// Test 1: our most important business rule.
// Rule 2 (rules-and-flows.md): "A time slot can never be booked twice for the same staff member.
// The first confirmed booking wins." The BACK END must refuse the second booking.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { client, nextTuesday, startTestApp } from './helpers.js'

let ctx
before(async () => {
  ctx = await startTestApp()
})
after(async () => {
  await ctx?.stop()
})

test('a time slot can only be booked once for the same staff member (second booking gets 409)', async () => {
  const { prisma, baseUrl } = ctx
  const salon = await prisma.salon.findUnique({ where: { slug: 'studio-ora-demo' } })
  const staff = await prisma.user.findUnique({ where: { email: 'staff@ora.test' } })
  const service = await prisma.service.findFirst({ where: { salonId: salon.id, name: 'Gel nails' } })
  const date = nextTuesday()
  const booking = (name, phone) => ({ serviceId: service.id, staffId: staff.id, date, time: '10:00', name, phone })

  // Client A books Blerta (staff) at 10:00: confirmed.
  const first = await client(baseUrl).post('/api/public/salons/studio-ora-demo/bookings', booking('Client A', '070111111'))
  assert.equal(first.status, 201, JSON.stringify(first.data))
  assert.equal(first.data.booking.status, 'confirmed')

  // Client B tries the same person and the same time: refused with 409 and a clear message.
  const second = await client(baseUrl).post('/api/public/salons/studio-ora-demo/bookings', booking('Client B', '070222222'))
  assert.equal(second.status, 409)
  assert.match(second.data.error, /just taken/i) // clear message for the client

  // A staff member adding a walk-in at the same time is refused too (the rule is in the back end, for everyone).
  const staffUser = client(baseUrl)
  await staffUser.signIn('staff@ora.test')
  const walkIn = await staffUser.post('/api/staff/bookings', {
    serviceId: service.id, date, time: '10:00', clientName: 'Walk-in', clientPhone: '070333333',
  })
  assert.equal(walkIn.status, 409)

  // The database has exactly ONE booking for that person at that time.
  const count = await prisma.booking.count({ where: { staffId: staff.id, status: 'confirmed' } })
  assert.equal(count, 1)
})
