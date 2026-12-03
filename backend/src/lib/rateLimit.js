// Very small in-memory rate limiter: at most `max` requests per `windowMs` per key.
// Enough for one server; it resets when the server restarts.
import { HttpError } from './http.js'

export function rateLimit({ max, windowMs, key = (req) => req.ip, message = 'Too many requests. Please wait a bit.' }) {
  const hits = new Map()
  return (req, res, next) => {
    const k = key(req)
    const now = Date.now()
    const recent = (hits.get(k) || []).filter((t) => now - t < windowMs)
    if (recent.length >= max) throw new HttpError(429, message)
    recent.push(now)
    hits.set(k, recent)
    if (hits.size > 10000) hits.clear() // keep memory bounded
    next()
  }
}
