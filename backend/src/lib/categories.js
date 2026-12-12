// What kinds of salons Ora serves. A salon picks one or more at sign-up (e.g. "hair,nails").
// The labels and suggested services live in frontend/src/categories.js; keep the ids in sync.
import { badRequest } from './http.js'

export const CATEGORY_IDS = ['hair', 'barber', 'nails', 'brows_lashes', 'makeup', 'skin', 'waxing']

// Accepts an array (or comma-separated text) and returns clean "hair,nails" text.
export function readCategories(value, { required = false } = {}) {
  const list = (Array.isArray(value) ? value : String(value ?? '').split(','))
    .map((v) => String(v).trim())
    .filter(Boolean)
  const unique = [...new Set(list)]
  const unknown = unique.filter((c) => !CATEGORY_IDS.includes(c))
  if (unknown.length) throw badRequest(`Unknown salon type: ${unknown.join(', ')}.`)
  if (required && unique.length === 0) throw badRequest('Please choose what your salon offers (at least one).')
  return unique.join(',')
}
