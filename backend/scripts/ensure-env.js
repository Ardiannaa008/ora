// Creates backend/.env from .env.example the first time, so a classmate who just
// cloned the repo doesn't have to make it by hand. If .env already exists, it only
// ADDS settings that are new in .env.example; it never changes values you have set.
// It also fills SESSION_SECRET with a random value (the secret that protects login sessions).
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const backendDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const envFile = join(backendDir, '.env')
const exampleFile = join(backendDir, '.env.example')

const keyOf = (line) => line.match(/^\s*([A-Z0-9_]+)\s*=/)?.[1]
const example = readFileSync(exampleFile, 'utf8')

let env
if (existsSync(envFile)) {
  env = readFileSync(envFile, 'utf8')
  const existing = new Set(env.split(/\r?\n/).map(keyOf).filter(Boolean))
  const missing = example.split(/\r?\n/).filter((line) => keyOf(line) && !existing.has(keyOf(line)))
  if (missing.length) {
    env = `${env.replace(/\s*$/, '')}\n\n# Added from .env.example\n${missing.join('\n')}\n`
    console.log(`Added to backend/.env: ${missing.map(keyOf).join(', ')}`)
  } else {
    console.log('backend/.env is up to date.')
  }
} else {
  env = example
  console.log('Created backend/.env from .env.example.')
}

// Give SESSION_SECRET a random value if it's empty.
env = env.replace(/^SESSION_SECRET=\s*(""|'')?\s*$/m, () => `SESSION_SECRET="${randomBytes(48).toString('hex')}"`)

writeFileSync(envFile, env)
