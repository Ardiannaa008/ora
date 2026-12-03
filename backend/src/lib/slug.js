// Turns a salon name into its link: "Studio Nails Tetovë" -> "studio-nails-tetove",
// "Салон Лепота" -> "salon-lepota". Links are ora-booking.com/<slug>.
import { prisma } from '../db.js'
import { badRequest } from './http.js'

const CYRILLIC = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ѓ: 'gj', е: 'e', ж: 'zh', з: 'z', ѕ: 'dz', и: 'i', ј: 'j',
  к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ќ: 'kj',
  у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', џ: 'dzh', ш: 'sh',
}

// Words the website itself uses, so no salon can take them.
const RESERVED = new Set(['login', 'register', 'dashboard', 'api', 'uploads', 'admin', 'b', 'assets', 'health', 'ora'])

export function slugify(name) {
  return name
    .toLowerCase()
    .split('')
    .map((ch) => CYRILLIC[ch] ?? ch)
    .join('')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // ë -> e, ç -> c
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

export function checkSlug(slug) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 40) {
    throw badRequest('The link can use 3–40 lowercase letters, numbers and dashes, e.g. studio-nails.')
  }
  if (RESERVED.has(slug)) throw badRequest('That link is reserved. Please choose another.')
  return slug
}

// Picks "studio-nails", or "studio-nails-2" if it's taken, and so on.
export async function uniqueSlug(name) {
  let base = slugify(name)
  if (base.length < 3 || RESERVED.has(base)) base = `salon-${base}`.replace(/-+$/, '')
  for (let i = 1; i < 1000; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`
    const taken = await prisma.salon.findUnique({ where: { slug: candidate } })
    if (!taken) return candidate
  }
  throw badRequest('Could not create a link for this salon name.')
}
