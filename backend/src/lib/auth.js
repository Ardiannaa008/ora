// Sign-in with Passport.js, the standard sign-in library for Express.
// - Passwords are hashed with bcrypt (never stored as plain text).
// - After sign-in, Passport keeps only the user's id in a server-side session (Session table);
//   the browser gets a random session id in an httpOnly cookie that page scripts can't read.
// - Roles: owner, staff, admin. Clients have no account (they book with name + phone).
import bcrypt from 'bcryptjs'
import passport from 'passport'
import { Strategy as LocalStrategy } from 'passport-local'
import { prisma } from '../db.js'
import { badRequest, HttpError } from './http.js'

export const hashPassword = (password) => bcrypt.hash(password, 12)

export function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < 8) throw badRequest('Password must be at least 8 characters.')
  if (password.length > 200) throw badRequest('Password is too long.')
  return password
}


// Email + password check. Same message for "no such email" and "wrong password",
// so nobody can find out who has an account.
passport.use(
  new LocalStrategy({ usernameField: 'email', passwordField: 'password' }, async (email, password, done) => {
    try {
      const user = await prisma.user.findUnique({
        where: { email: String(email).trim().toLowerCase() },
        include: { salon: true },
      })
      const ok = user?.passwordHash && user.active && (await bcrypt.compare(String(password), user.passwordHash))
      if (!ok) return done(null, false, { message: 'Wrong email or password.' })
      return done(null, user)
    } catch (error) {
      return done(error)
    }
  }),
)

// Only the user's id goes into the session; on every request Passport loads the user again,
// so a removed or deactivated user is signed out immediately.
passport.serializeUser((user, done) => done(null, user.id))
passport.deserializeUser(async (id, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { id }, include: { salon: true } })
    done(null, user?.active ? user : false)
  } catch (error) {
    done(error)
  }
})

export { passport }

// Promise versions of Passport's callbacks, so routes can use async/await.
export function authenticateLocal(req, res) {
  return new Promise((resolve, reject) => {
    passport.authenticate('local', (error, user, info) => (error ? reject(error) : resolve({ user, info })))(req, res)
  })
}

export const logIn = (req, user) => new Promise((resolve, reject) => req.login(user, (e) => (e ? reject(e) : resolve())))
export const logOut = (req) => new Promise((resolve, reject) => req.logout((e) => (e ? reject(e) : resolve())))

/**
 * Route guard: only signed-in users with one of these roles may continue.
 *   401 = not signed in, 403 = signed in but the wrong role.
 * For salon roles (owner, staff) it also sets req.salon, so every query can be limited to
 * the user's own salon.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw new HttpError(401, 'Please sign in.')
    if (!roles.includes(req.user.role)) throw new HttpError(403, "Your account doesn't have access to this.")
    if (req.user.role !== 'admin') {
      if (!req.user.salon || req.user.salon.deletedAt) throw new HttpError(403, 'Your salon account is not active.')
      req.salon = req.user.salon
    }
    next()
  }
}

// Where each role starts after signing in (the front end uses the same paths).
export const ROLE_HOME = { owner: '/dashboard', staff: '/staff', admin: '/admin' }

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    home: ROLE_HOME[user.role] ?? '/',
    salon: user.salon ? { id: user.salon.id, slug: user.salon.slug, name: user.salon.name } : null,
  }
}
