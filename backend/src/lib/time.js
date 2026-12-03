// Time zone helpers. The database stores exact moments in UTC; salons think in local
// time ("Tuesday 10:00 in Skopje"). These functions convert between the two using the
// built-in Intl API, so summer/winter time is handled without an extra library.

// How many minutes the time zone is ahead of UTC at a given moment.
function offsetMinutes(timeZone, date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return Math.round((asUtc - date.getTime()) / 60000)
}

// "2026-12-24" + "10:30" in Europe/Skopje -> the exact UTC moment.
export function zonedToUtc(dateStr, hhmm, timeZone) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [h, min] = hhmm.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, h, min)
  let result = guess - offsetMinutes(timeZone, new Date(guess)) * 60000
  // Second pass corrects the rare case where the guess crossed a summer-time change.
  result = guess - offsetMinutes(timeZone, new Date(result)) * 60000
  return new Date(result)
}

// An exact moment -> { date: "2026-12-24", time: "10:30" } in the salon's time zone.
export function utcToZoned(date, timeZone) {
  const shifted = new Date(date.getTime() + offsetMinutes(timeZone, date) * 60000)
  const iso = shifted.toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

// 0 = Sunday ... 6 = Saturday, for a "YYYY-MM-DD" date.
export function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

// Today's date in the salon's time zone.
export function todayIn(timeZone, now = new Date()) {
  return utcToZoned(now, timeZone).date
}
