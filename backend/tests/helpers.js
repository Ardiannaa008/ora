// Test helpers: every test file gets its OWN temporary database (migrations + seed data)
// and its own copy of the app on a free port, so tests never touch backend/dev.db.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BACKEND_DIR = fileURLToPath(new URL('..', import.meta.url))

export const DEMO_PASSWORD = 'OraDemo2026!' // the seed users' test password (see prisma/seed.js)

export async function startTestApp() {
  const dbFile = join(tmpdir(), `ora-test-${Date.now()}-${randomBytes(4).toString('hex')}.db`)
  // Set before the app is imported; dotenv never overrides values that are already set.
  Object.assign(process.env, {
    DATABASE_URL: `file:${dbFile}`,
    SESSION_SECRET: randomBytes(48).toString('hex'),
    ANTHROPIC_API_KEY: '', // tests never call the real AI (and never cost money)
    NODE_ENV: 'test',
  })

  // Fixed commands (no user input), run through the shell so `npx` also works on Windows.
  for (const command of ['npx prisma migrate deploy', 'node prisma/seed.js']) {
    const run = spawnSync(command, { cwd: BACKEND_DIR, env: process.env, shell: true, encoding: 'utf8' })
    if (run.status !== 0) throw new Error(`${command} failed:\n${run.stdout}\n${run.stderr}`)
  }

  const { app } = await import('../src/app.js')
  const { prisma } = await import('../src/db.js')
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  return {
    baseUrl,
    prisma,
    async stop() {
      await new Promise((resolve) => server.close(resolve))
      await prisma.$disconnect()
      try {
        rmSync(dbFile, { force: true })
      } catch {
        // Windows may still hold the file for a moment; it's in the temp folder anyway.
      }
    },
  }
}

// A tiny HTTP client that remembers the login cookie, like a browser.
export function client(baseUrl) {
  let cookie = ''
  async function request(method, path, body) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) cookie = setCookie.split(';')[0]
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text()
    return { status: res.status, data }
  }
  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body ?? {}),
    patch: (path, body) => request('PATCH', path, body ?? {}),
    signIn: (email) => request('POST', '/api/auth/login', { email, password: DEMO_PASSWORD }),
  }
}

// The next Tuesday at least 3 days from now (the demo salon is open Monday–Saturday),
// so tests never depend on today's date or the "book at least 1 hour ahead" rule.
export function nextTuesday() {
  const d = new Date()
  d.setDate(d.getDate() + 3)
  while (d.getDay() !== 2) d.setDate(d.getDate() + 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
