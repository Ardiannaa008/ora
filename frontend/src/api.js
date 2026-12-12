// Tiny helper for talking to the back end. Throws an Error with the server's message.
export async function api(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: form ?? (body ? JSON.stringify(body) : undefined),
    credentials: 'same-origin',
  })
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (!res.ok) {
    const error = new Error(data?.error || `Something went wrong (${res.status}).`)
    error.status = res.status
    throw error
  }
  return data
}

export const euro = (cents) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`

// Today in the browser's time zone as "YYYY-MM-DD" (salons and clients are in the same zone).
export function todayString(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first

// Readable text colour (white or dark) on top of any background colour.
export function textOn(hex) {
  const n = parseInt((hex || '#3D1E4F').slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // WCAG contrast ratio against white and against deep plum; pick the clearer one.
  // (Ora's coral gets plum text, as the brand book says: white on coral is too weak.)
  const plumLuminance = 0.0137 // relative luminance of #2a1438
  const onWhite = 1.05 / (luminance + 0.05)
  const onPlum = (luminance + 0.05) / (plumLuminance + 0.05)
  return onPlum >= onWhite ? '#2a1438' : '#ffffff'
}
