// Test 2: signed-out requests are refused (every endpoint is closed by default).
// Plus: the wrong role is refused (403), and nobody can open another salon's data by changing an id (404).
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { client, startTestApp } from './helpers.js'

let ctx
before(async () => {
  ctx = await startTestApp()
})
after(async () => {
  await ctx?.stop()
})

test('signed-out requests are refused with 401', async () => {
  const visitor = client(ctx.baseUrl) // no login cookie
  for (const [method, path] of [
    ['get', '/api/owner/bookings'],
    ['get', '/api/owner/clients'],
    ['get', '/api/staff/bookings'],
    ['get', '/api/admin/salons'],
    ['patch', '/api/owner/bookings/any-id'],
  ]) {
    const res = await visitor[method](path)
    assert.equal(res.status, 401, `${method.toUpperCase()} ${path} should be 401, got ${res.status}`)
    assert.equal(res.data.error, 'Please sign in.')
  }
  // ...while the client side of the booking flow stays public on purpose (no account needed).
  assert.equal((await visitor.get('/api/public/salons/studio-ora-demo')).status, 200)
})

test('the wrong role is refused with 403', async () => {
  const staff = client(ctx.baseUrl)
  assert.equal((await staff.signIn('staff@ora.test')).status, 200)
  assert.equal((await staff.get('/api/owner/clients')).status, 403) // staff can't see the client list
  assert.equal((await staff.get('/api/admin/salons')).status, 403)

  const owner = client(ctx.baseUrl)
  await owner.signIn('owner@ora.test')
  assert.equal((await owner.get('/api/admin/salons')).status, 403) // owners aren't platform admins
})

test("another salon's booking can't be opened or changed by changing the id (404)", async () => {
  const { baseUrl } = ctx
  // A second salon signs up and adds a booking to its own calendar.
  const other = client(baseUrl)
  const reg = await other.post('/api/auth/register', {
    salonName: 'Other Salon',
    ownerName: 'Other Owner',
    email: 'other.owner@example.com',
    phone: '+38970999999',
    password: 'other-pass-123',
    categories: ['nails'],
  })
  assert.equal(reg.status, 201, JSON.stringify(reg.data))
  const service = await other.post('/api/owner/services', { name: 'Manicure', price: '10', durationMinutes: 30 })
  const d = new Date(Date.now() + 5 * 864e5)
  while (d.getDay() === 0) d.setDate(d.getDate() + 1)
  const date = d.toISOString().slice(0, 10)
  const added = await other.post('/api/owner/bookings', {
    serviceId: service.data.service.id, date, time: '12:00', clientName: 'Their client', clientPhone: '070444444',
  })
  assert.equal(added.status, 201, JSON.stringify(added.data))
  const theirBookingId = added.data.booking.id

  // The demo salon's owner and staff try to change that booking by putting its id in the address.
  const owner = client(baseUrl)
  await owner.signIn('owner@ora.test')
  assert.equal((await owner.patch(`/api/owner/bookings/${theirBookingId}`, { status: 'cancelled' })).status, 404)

  const staff = client(baseUrl)
  await staff.signIn('staff@ora.test')
  assert.equal((await staff.patch(`/api/staff/bookings/${theirBookingId}`, { status: 'no_show' })).status, 404)

  // And the booking is unchanged in the database.
  const stillThere = await ctx.prisma.booking.findUnique({ where: { id: theirBookingId } })
  assert.equal(stillThere.status, 'confirmed')
})
