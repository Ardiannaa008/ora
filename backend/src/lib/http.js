// Small helpers for errors and input checking, shared by all routes.
// Every check throws an HttpError; the error handler in server.js turns it into JSON.

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const badRequest = (message) => new HttpError(400, message)
export const notFound = (message = 'Not found') => new HttpError(404, message)

// A text field: trimmed, max length, optional or required. Returns null when empty.
export function text(value, label, { max = 200, required = false } = {}) {
  const v = typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim()
  if (!v) {
    if (required) throw badRequest(`${label} is required.`)
    return null
  }
  if (v.length > max) throw badRequest(`${label} is too long (max ${max} characters).`)
  return v
}

// A whole number between min and max.
export function int(value, label, min, max) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) {
    throw badRequest(`${label} must be a whole number from ${min} to ${max}.`)
  }
  return n
}

export function bool(value) {
  return value === true || value === 'true' || value === 1 || value === '1'
}

export function hexColor(value, label) {
  const v = text(value, label, { max: 7 })
  if (v && !/^#[0-9a-fA-F]{6}$/.test(v)) throw badRequest(`${label} must look like #3D1E4F.`)
  return v
}

export function timeOfDay(value, label) {
  const v = text(value, label, { max: 5, required: true })
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw badRequest(`${label} must be a time like 09:00.`)
  return v
}

export function dateString(value, label) {
  const v = text(value, label, { max: 10, required: true })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) {
    throw badRequest(`${label} must be a date like 2026-12-24.`)
  }
  return v
}

export function email(value, label = 'Email', { required = false } = {}) {
  const v = text(value, label, { max: 200, required })
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw badRequest(`${label} doesn't look like an email address.`)
  return v ? v.toLowerCase() : null
}

// Phone numbers: keep digits and a leading +. "00389..." becomes "+389...".
// Rule 8: the phone number identifies the client at a salon, so it must be stored the same way every time.
export function phone(value, label = 'Phone number', { required = true } = {}) {
  const raw = text(value, label, { max: 30, required })
  if (!raw) return null
  let v = raw.replace(/[\s\-().]/g, '')
  if (v.startsWith('00')) v = `+${v.slice(2)}`
  if (!/^\+?\d{8,15}$/.test(v)) throw badRequest(`${label} must have 8 to 15 digits, e.g. +389 70 123 456.`)
  return v
}

export function minutesOf(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function hhmmOf(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${h}:${m}`
}
