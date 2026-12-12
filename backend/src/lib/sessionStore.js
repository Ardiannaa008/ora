// Where express-session keeps login sessions: the Session table in our own database (via Prisma),
// so people stay signed in when the server restarts. express-session calls these methods for us.
import session from 'express-session'
import { prisma } from '../db.js'

const DAY = 24 * 60 * 60 * 1000

export class PrismaSessionStore extends session.Store {
  constructor() {
    super()
    // Remove expired sessions once an hour.
    this.cleanup = setInterval(() => {
      prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {})
    }, 60 * 60 * 1000)
    this.cleanup.unref() // don't keep the process alive just for this (important for tests)
  }

  expiryOf(sess) {
    return sess?.cookie?.expires ? new Date(sess.cookie.expires) : new Date(Date.now() + DAY)
  }

  get(sid, callback) {
    prisma.session
      .findUnique({ where: { sid } })
      .then((row) => {
        if (!row || row.expiresAt < new Date()) return callback(null, null)
        callback(null, JSON.parse(row.data))
      })
      .catch(callback)
  }

  set(sid, sess, callback = () => {}) {
    const data = JSON.stringify(sess)
    const expiresAt = this.expiryOf(sess)
    prisma.session
      .upsert({ where: { sid }, create: { sid, data, expiresAt }, update: { data, expiresAt } })
      .then(() => callback(null))
      .catch(callback)
  }

  touch(sid, sess, callback = () => {}) {
    prisma.session
      .updateMany({ where: { sid }, data: { expiresAt: this.expiryOf(sess) } })
      .then(() => callback(null))
      .catch(callback)
  }

  destroy(sid, callback = () => {}) {
    prisma.session
      .deleteMany({ where: { sid } })
      .then(() => callback(null))
      .catch(callback)
  }
}
