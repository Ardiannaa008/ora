// Platform admin (Ardiana). From rules-and-flows.md:
//   can: see all salons, help with setup, pause/suspend a salon that hasn't paid, see usage statistics
//   cannot: read clients' personal data (so these answers contain counts, never client names or phones)
import { Router } from 'express'
import { prisma } from '../db.js'
import { requireRole } from '../lib/auth.js'
import { badRequest, notFound } from '../lib/http.js'
import { monthSpend } from '../lib/aiBudget.js'

const router = Router()
router.use(requireRole('admin'))

const STATUSES = ['trial', 'active', 'paused', 'suspended']

const salonJson = (s) => ({
  id: s.id,
  name: s.name,
  slug: s.slug,
  city: s.city,
  phone: s.phone,
  published: s.published,
  plan: s.plan,
  subscriptionStatus: s.subscriptionStatus,
  trialEndsAt: s.trialEndsAt,
  paidUntil: s.paidUntil,
  createdAt: s.createdAt,
  counts: { team: s._count.users, services: s._count.services, bookings: s._count.bookings, clients: s._count.clients },
})

const countInclude = { _count: { select: { users: true, services: true, bookings: true, clients: true } } }

router.get('/salons', async (req, res) => {
  const salons = await prisma.salon.findMany({
    where: { deletedAt: null },
    include: countInclude,
    orderBy: { createdAt: 'desc' },
  })
  const spend = await monthSpend()
  res.json({
    salons: salons.map(salonJson),
    stats: {
      salons: salons.length,
      published: salons.filter((s) => s.published).length,
      bookings: salons.reduce((n, s) => n + s._count.bookings, 0),
      aiCostThisMonthUsd: spend.costMicros / 1_000_000,
    },
  })
})

// Rule 11: pause a salon that hasn't paid. Its page then shows "Online booking is paused, call us";
// existing bookings are kept.
router.patch('/salons/:id', async (req, res) => {
  const salon = await prisma.salon.findFirst({ where: { id: req.params.id, deletedAt: null } })
  if (!salon) throw notFound('Salon not found.')
  const status = String(req.body.subscriptionStatus ?? '')
  if (!STATUSES.includes(status)) throw badRequest(`Status must be one of: ${STATUSES.join(', ')}.`)
  const updated = await prisma.salon.update({
    where: { id: salon.id },
    data: { subscriptionStatus: status },
    include: countInclude,
  })
  res.json({ salon: salonJson(updated) })
})

export default router
