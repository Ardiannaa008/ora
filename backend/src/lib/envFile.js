// Reads and changes single settings in backend/.env (used by the local AI settings box).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BACKEND_DIR } from '../paths.js'

const ENV_FILE = join(BACKEND_DIR, '.env')

// Sets KEY="value" in backend/.env (replacing the old line, or adding it) and in the running server.
export function setEnvValue(key, value) {
  if (!/^[A-Z0-9_]+$/.test(key)) throw new Error('Invalid setting name')
  const safe = String(value).replace(/["\r\n]/g, '') // a value can't break out of its line
  const line = `${key}="${safe}"`
  let text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : ''
  const pattern = new RegExp(`^${key}=.*$`, 'm')
  text = pattern.test(text) ? text.replace(pattern, line) : `${text.replace(/\s*$/, '')}\n${line}\n`
  writeFileSync(ENV_FILE, text)
  process.env[key] = safe
}
