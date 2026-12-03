// Tests the AI cost protection WITHOUT spending money:
// a fake "Anthropic" server answers like the real API and reports token usage,
// and a temporary copy of the database is used. Run from the repo root:
//   node backend/scripts/test-ai-budget.js
import { copyFileSync, existsSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BACKEND_DIR } from '../src/paths.js'

// ---- Fake Anthropic API: every answer "uses" 1000 input + 200 output tokens ----
let apiCalls = 0
const fake = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    apiCalls++
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: `msg_${apiCalls}`,
        type: 'message',
        role: 'assistant',
        model: JSON.parse(body).model,
        content: [{ type: 'text', text: 'Fake AI answer' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 1000, output_tokens: 200 },
      }),
    )
  })
})
await new Promise((r) => fake.listen(0, '127.0.0.1', r))

// ---- Settings for this test only (a copy of the database, the fake API, a small budget) ----
const testDb = join(tmpdir(), `ora-ai-budget-test-${Date.now()}.db`)
copyFileSync(join(BACKEND_DIR, 'dev.db'), testDb)
Object.assign(process.env, {
  DATABASE_URL: `file:${testDb}`,
  ANTHROPIC_API_KEY: 'sk-ant-test-not-a-real-key-000000000000',
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${fake.address().port}`,
  ANTHROPIC_MODEL: 'claude-opus-5-5',
})

const { answerChat } = await import('../src/lib/chatbot.js')
const { monthSpend, resetUsageCounters } = await import('../src/lib/aiBudget.js')
const { prisma } = await import('../src/db.js')
await prisma.aiSpend.deleteMany() // start this month at $0 in the copy

let failures = 0
const check = (label, ok, extra = '') => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` (${extra})` : ''}`)
}
const data = (salonId) => ({
  salon: { id: salonId, name: 'Test Salon', phone: '+38970000000', cancelWindowHours: 24, maxDaysAhead: 60 },
  services: [],
  staff: [],
  openingHours: [],
  faqs: [],
})
const ask = (salonId, visitorKey) => answerChat(data(salonId), [{ role: 'user', content: 'How much is a manicure?' }], { visitorKey })
const limits = (o) => {
  Object.assign(process.env, {
    AI_MONTHLY_BUDGET_USD: String(o.budget),
    AI_LIMIT_PER_VISITOR_HOUR: String(o.hour),
    AI_LIMIT_PER_VISITOR_DAY: String(o.day),
    AI_LIMIT_PER_SALON_DAY: String(o.salon),
  })
  resetUsageCounters()
}

try {
  // 1. Per-client limit: 3 AI answers per hour, then free answers.
  limits({ budget: 20, hour: 3, day: 30, salon: 100 })
  const r1 = []
  for (let i = 0; i < 4; i++) r1.push(await ask('salon-a', 'visitor-1'))
  check('client gets 3 AI answers', r1.slice(0, 3).every((r) => r.mode === 'ai'))
  check('4th answer is free (client limit)', r1[3].mode === 'free' && r1[3].reason === 'visitor_limit', r1[3].reason)
  check('another client still gets AI', (await ask('salon-a', 'visitor-2')).mode === 'ai')

  // 2. Per-salon limit: 2 AI answers per day for one salon.
  limits({ budget: 20, hour: 100, day: 100, salon: 2 })
  const r2 = []
  for (let i = 0; i < 3; i++) r2.push(await ask('salon-b', `visitor-${10 + i}`))
  check('salon limit: 3rd answer is free', r2[2].mode === 'free' && r2[2].reason === 'salon_limit', r2[2].reason)
  check('other salons still get AI', (await ask('salon-c', 'visitor-20')).mode === 'ai')

  // 3. Budget: $0.10. Each fake answer costs 1000*$4/1M + 200*$20/1M = $0.008.
  await prisma.aiSpend.deleteMany()
  limits({ budget: 0.1, hour: 1000, day: 1000, salon: 1000 })
  const callsBefore = apiCalls
  let aiAnswers = 0
  let last
  for (let i = 0; i < 50; i++) {
    last = await ask('salon-d', `visitor-budget-${i}`)
    if (last.mode !== 'ai') break
    aiAnswers++
  }
  const spent = (await monthSpend()).costMicros / 1e6
  check('budget: AI stops with reason "budget"', last.mode === 'free' && last.reason === 'budget', last.reason)
  check('budget: never spent more than $0.10', spent <= 0.1, `spent $${spent.toFixed(4)} in ${aiAnswers} AI answers`)
  check('budget: each answer counted as $0.008', Math.abs(spent - aiAnswers * 0.008) < 1e-9)
  check('budget: no API call after it stopped', apiCalls - callsBefore === aiAnswers)

  // 4. Budget 0 = AI off, no API call at all.
  limits({ budget: 0, hour: 1000, day: 1000, salon: 1000 })
  const before = apiCalls
  const r4 = await ask('salon-e', 'visitor-30')
  check('budget $0: free answer, no API call', r4.mode === 'free' && r4.reason === 'budget' && apiCalls === before)
} finally {
  await prisma.$disconnect()
  fake.close()
  if (existsSync(testDb)) rmSync(testDb)
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL AI BUDGET TESTS PASSED')
process.exit(failures ? 1 : 0)
