// Owner login. Passwords are hashed with bcrypt (never stored as plain text).
// After login the browser gets a signed token in an httpOnly cookie, which page
// JavaScript cannot read, so a malicious script can't steal it.
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../db.js'
import { HttpError } from './http.js'

const COOKIE = 'ora_session'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000 // stay logged in for 7 days

function secret() {
  const s = process.env.JWT_SECRET
  if (!s || s.length < 32) {
    throw new Error('JWT_SECRET is missing in backend/.env. Run `npm run db:migrate` to create it.')
  }
  return s
}

export const hashPassword = (password) => bcrypt.hash(password, 12)
export const checkPassword = (password, hash) => bcrypt.compare(password, hash)

export function setSessionCookie(res, user) {
  const token = jwt.sign({ sub: user.id }, secret(), { expiresIn: '7d' })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_MS,
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE)
}

// Returns the logged-in user (with their salon) or null.
export async function currentUser(req) {
  const token = req.cookies?.[COOKIE]
  if (!token) return null
  try {
    const { sub } = jwt.verify(token, secret())
    const user = await prisma.user.findUnique({ where: { id: sub }, include: { salon: true } })
    return user?.active ? user : null
  } catch {
    return null
  }
}

// Middleware for owner-only routes: req.user and req.salon are set afterwards.
// Rule 7: only the owner changes prices, services and staff.
export async function requireOwner(req, res, next) {
  const user = await currentUser(req)
  if (!user) throw new HttpError(401, 'Please log in.')
  if (user.role !== 'owner' || !user.salon) throw new HttpError(403, 'Only the salon owner can do this.')
  req.user = user
  req.salon = user.salon
  next()
}

export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, salonId: user.salonId }
}
