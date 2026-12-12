// Seed data: a ready-to-try demo salon and one test login for every role.
// Runs as part of `npm run db:migrate` (and on its own with `npm run db:seed`).
// Safe to run many times: it updates the demo data instead of making copies.
//
// TEST LOGINS (test-only values, for trying the app locally; never use them for a real salon):
//   admin@ora.test  / OraDemo2026!   platform admin  -> /admin
//   owner@ora.test  / OraDemo2026!   salon owner     -> /dashboard
//   staff@ora.test  / OraDemo2026!   staff member    -> /staff
// Clients don't log in: they book on http://localhost:5173/studio-ora-demo with name + phone.
import { hashPassword } from '../src/lib/auth.js'
import { prisma } from '../src/db.js'

const DEMO_PASSWORD = 'OraDemo2026!'
const SLUG = 'studio-ora-demo'
const WEEK = [1, 2, 3, 4, 5, 6] // Monday–Saturday

async function upsertUser({ email, name, role, salonId, phone }) {
  const passwordHash = await hashPassword(DEMO_PASSWORD)
  return prisma.user.upsert({
    where: { email },
    create: { email, name, role, salonId, phone, passwordHash },
    update: { name, role, salonId, active: true, passwordHash },
  })
}

async function main() {
  // 1. Platform admin (no salon)
  await upsertUser({ email: 'admin@ora.test', name: 'Ora Admin', role: 'admin', salonId: null })

  // 2. Demo salon, published, with Ora's colours
  const salonData = {
    name: 'Studio Ora Demo',
    phone: '+38970000111',
    email: 'owner@ora.test',
    address: 'Rr. Ilirida 1',
    city: 'Tetovo',
    description: 'Demo salon for trying Ora: nails, lashes and hair in the centre of Tetovo.',
    categories: 'nails,brows_lashes,hair',
    instagram: 'booking.ora',
    primaryColor: '#3D1E4F',
    accentColor: '#FF6B5B',
    published: true,
    chatbotEnabled: true,
    subscriptionStatus: 'active',
  }
  const salon = await prisma.salon.upsert({
    where: { slug: SLUG },
    create: { slug: SLUG, ...salonData },
    update: salonData,
  })

  // 3. Owner and one staff member (both take clients)
  const owner = await upsertUser({ email: 'owner@ora.test', name: 'Arta (owner)', role: 'owner', salonId: salon.id })
  const staff = await upsertUser({ email: 'staff@ora.test', name: 'Blerta (staff)', role: 'staff', salonId: salon.id, phone: '+38970000222' })

  // 4. Opening hours and working hours: Mon–Sat 09:00–19:00 (owner) / 10:00–18:00 (staff)
  await prisma.openingHours.deleteMany({ where: { salonId: salon.id } })
  await prisma.openingHours.createMany({ data: WEEK.map((weekday) => ({ salonId: salon.id, weekday, opensAt: '09:00', closesAt: '19:00' })) })
  for (const [user, from, to] of [[owner, '09:00', '19:00'], [staff, '10:00', '18:00']]) {
    await prisma.workingHours.deleteMany({ where: { userId: user.id } })
    await prisma.workingHours.createMany({ data: WEEK.map((weekday) => ({ userId: user.id, weekday, startsAt: from, endsAt: to })) })
  }

  // 5. Services (only created the first time) and who does them
  if ((await prisma.service.count({ where: { salonId: salon.id } })) === 0) {
    await prisma.service.createMany({
      data: [
        { salonId: salon.id, name: 'Gel nails', priceCents: 1500, durationMinutes: 60, description: 'Shaping and a colour of your choice' },
        { salonId: salon.id, name: 'Lash lift', priceCents: 2500, durationMinutes: 45 },
        { salonId: salon.id, name: 'Haircut & blow-dry', priceCents: 1200, durationMinutes: 45 },
      ],
    })
  }
  const services = await prisma.service.findMany({ where: { salonId: salon.id, active: true } })
  const byName = Object.fromEntries(services.map((s) => [s.name, s]))
  const doesWhat = [
    [owner, ['Gel nails', 'Lash lift', 'Haircut & blow-dry']],
    [staff, ['Gel nails', 'Haircut & blow-dry']],
  ]
  for (const [user, names] of doesWhat) {
    await prisma.staffService.deleteMany({ where: { userId: user.id } })
    await prisma.staffService.createMany({
      data: names.filter((n) => byName[n]).map((n) => ({ userId: user.id, serviceId: byName[n].id })),
    })
  }

  // 6. Two FAQs for the page and the chat box (only the first time)
  if ((await prisma.faq.count({ where: { salonId: salon.id } })) === 0) {
    await prisma.faq.createMany({
      data: [
        { salonId: salon.id, question: 'Do you accept cards?', answer: 'Yes, we accept cash and cards in the salon.', sortOrder: 0 },
        { salonId: salon.id, question: 'A keni parking?', answer: 'Po, ka parking falas para sallonit.', sortOrder: 1 },
      ],
    })
  }

  console.log('Seed data ready: Studio Ora Demo (/studio-ora-demo) + test logins admin@ora.test, owner@ora.test, staff@ora.test')
}

try {
  await main()
} finally {
  await prisma.$disconnect()
}
