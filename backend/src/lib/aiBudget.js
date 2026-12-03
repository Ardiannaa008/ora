// Keeps the AI chat box from costing too much. Three protections:
//   1. Monthly budget (e.g. $20 for all salons together). Before each AI answer we check that
//      even the MOST that answer could cost still fits; if not, the chat uses free answers.
//      So the budget is never passed. It starts again on the 1st of each month.
//   2. Per visitor: at most N AI answers per hour and per day for one person (by IP address).
//   3. Per salon: at most N AI answers per day, so one salon can't use up everyone's budget.
// When a limit is reached, clients still get FREE answers. They're not blocked.
//
// Costs are estimates from the token counts Anthropic returns and the public prices below.
// For a hard limit on Anthropic's side too, also set a spend limit in console.anthropic.com.
import { prisma } from '../db.js'

// Price in US dollars per 1 million tokens (input, output). Check the current prices at
// https://platform.claude.com/docs/en/about-claude/pricing when you change models.
// Handy fact: "$4 per 1M tokens" = 4 millionths of a dollar ("micros") per token.
const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
}
// If a different model answers (automatic fallback) or the model isn't in the list, we count the
// most expensive current price, so our estimate is never too low.
const SAFE_PRICE = { input: 10, output: 50 }

const priceOf = (model) => PRICES[model] ?? SAFE_PRICE

function numberFromEnv(name, fallback) {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : 0 // a broken value means "no AI" (the safe choice)
}

export function aiLimits() {
  return {
    budgetUsd: numberFromEnv('AI_MONTHLY_BUDGET_USD', 20),
    perVisitorHour: Math.floor(numberFromEnv('AI_LIMIT_PER_VISITOR_HOUR', 10)),
    perVisitorDay: Math.floor(numberFromEnv('AI_LIMIT_PER_VISITOR_DAY', 30)),
    perSalonDay: Math.floor(numberFromEnv('AI_LIMIT_PER_SALON_DAY', 100)),
  }
}

export const monthKey = (date = new Date()) => date.toISOString().slice(0, 7) // "2026-12" (UTC)

export async function monthSpend() {
  const month = monthKey()
  const row = await prisma.aiSpend.findUnique({ where: { month } })
  return row ?? { month, costMicros: 0, requests: 0, inputTokens: 0, outputTokens: 0 }
}

// ---------- Visitor and salon limits (kept in memory; a server restart resets them) ----------

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const visitorHits = new Map() // ip -> [timestamps]
const salonHits = new Map() // salonId -> [timestamps]

function recent(map, key, windowMs) {
  const now = Date.now()
  const list = (map.get(key) ?? []).filter((t) => now - t < windowMs)
  map.set(key, list)
  return list
}

// Returns null if this AI answer is allowed, otherwise the reason ("visitor_limit" / "salon_limit").
function checkUsageLimits(visitorKey, salonId) {
  const limits = aiLimits()
  const visitorDay = recent(visitorHits, visitorKey, DAY)
  const visitorHour = visitorDay.filter((t) => Date.now() - t < HOUR)
  if (visitorHour.length >= limits.perVisitorHour || visitorDay.length >= limits.perVisitorDay) return 'visitor_limit'
  if (recent(salonHits, salonId, DAY).length >= limits.perSalonDay) return 'salon_limit'
  return null
}

function countUsage(visitorKey, salonId) {
  const now = Date.now()
  visitorHits.set(visitorKey, [...recent(visitorHits, visitorKey, DAY), now])
  salonHits.set(salonId, [...recent(salonHits, salonId, DAY), now])
  if (visitorHits.size > 50000) visitorHits.clear() // keep memory bounded
}

// ---------- Budget ----------

let reservedMicros = 0 // money "held" for AI answers that are running right now

// The most one AI answer could cost: all input tokens (estimated generously from the text
// length) plus the full max_tokens of output, at the higher of the model / fallback price.
export function worstCaseMicros(model, inputChars, maxTokens, mayFallback) {
  const p = mayFallback ? SAFE_PRICE : priceOf(model)
  const inputTokens = Math.ceil(inputChars / 2) + 200 // real text is ~3–4 characters per token
  return Math.ceil(inputTokens * p.input + maxTokens * p.output)
}

/**
 * Decides whether an AI answer may run. Returns { ok: true, release } or { ok: false, reason }.
 * Call release() when the AI call is finished (whether it worked or not).
 */
export async function reserveAiAnswer({ visitorKey, salonId, worstMicros }) {
  const { budgetUsd } = aiLimits()
  if (budgetUsd <= 0) return { ok: false, reason: 'budget' }
  const limitReason = checkUsageLimits(visitorKey, salonId)
  if (limitReason) return { ok: false, reason: limitReason }

  const spent = (await monthSpend()).costMicros
  if (spent + reservedMicros + worstMicros > budgetUsd * 1_000_000) return { ok: false, reason: 'budget' }

  reservedMicros += worstMicros
  countUsage(visitorKey, salonId)
  let released = false
  return {
    ok: true,
    release: () => {
      if (!released) reservedMicros -= worstMicros
      released = true
    },
  }
}

// What one answer really cost, from the token counts in the API response.
export function costMicros(model, usage, usedFallback) {
  const p = usedFallback ? SAFE_PRICE : priceOf(model)
  const input = usage.input_tokens ?? 0
  const output = usage.output_tokens ?? 0 // includes the model's thinking tokens
  const cacheWrite = usage.cache_creation_input_tokens ?? 0
  const cacheRead = usage.cache_read_input_tokens ?? 0
  return Math.ceil(input * p.input + output * p.output + cacheWrite * p.input * 1.25 + cacheRead * p.input * 0.1)
}

export async function recordSpend(micros, usage) {
  const month = monthKey()
  const data = {
    costMicros: { increment: micros },
    requests: { increment: 1 },
    inputTokens: { increment: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) },
    outputTokens: { increment: usage.output_tokens ?? 0 },
  }
  await prisma.aiSpend.upsert({
    where: { month },
    create: {
      month,
      costMicros: micros,
      requests: 1,
      inputTokens: data.inputTokens.increment,
      outputTokens: data.outputTokens.increment,
    },
    update: data,
  })
}

// For tests: forget the in-memory visitor/salon counters.
export function resetUsageCounters() {
  visitorHits.clear()
  salonHits.clear()
}
