// Flow 2 from rules-and-flows.md: service -> staff -> free time -> name + phone -> confirmed.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, euro, todayString, weekdayOf } from '../api.js'

// Days to show in the date strip (closed days are shown but disabled).
function DateStrip({ value, onChange, openDays, maxDays, t }) {
  const days = useMemo(() => Array.from({ length: Math.min(maxDays + 1, 21) }, (_, i) => todayString(i)), [maxDays])
  return (
    <div className="date-strip" role="listbox" aria-label={t.chooseDay}>
      {days.map((d) => {
        const wd = weekdayOf(d)
        const closed = !openDays.has(wd)
        return (
          <button
            key={d}
            type="button"
            className="date-strip__day"
            aria-pressed={value === d}
            disabled={closed}
            onClick={() => onChange(d)}
          >
            <span>{t.short[wd]}</span>
            <strong>{Number(d.slice(8))}</strong>
          </button>
        )
      })}
    </div>
  )
}

export function BookingFlow({ data, t, initialServiceId, onDone }) {
  const { salon, services, staff, openingHours } = data
  const openDays = new Set(openingHours.map((h) => h.weekday))
  const [serviceId, setServiceId] = useState(initialServiceId ?? null)
  const [staffId, setStaffId] = useState('any')
  const [date, setDate] = useState(() => {
    for (let i = 0; i < 14; i++) if (openDays.has(weekdayOf(todayString(i)))) return todayString(i)
    return todayString()
  })
  const [slots, setSlots] = useState(null)
  const [time, setTime] = useState('')
  const [details, setDetails] = useState({ name: '', phone: '', email: '', marketingConsent: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (initialServiceId) setServiceId(initialServiceId)
  }, [initialServiceId])

  const service = services.find((s) => s.id === serviceId)
  const doers = staff.filter((s) => s.serviceIds.includes(serviceId))

  useEffect(() => {
    if (!serviceId) return
    setSlots(null)
    setTime('')
    const q = new URLSearchParams({ serviceId, date, staffId })
    api(`/public/salons/${salon.slug}/slots?${q}`)
      .then((r) => setSlots(r.slots))
      .catch((err) => { setSlots([]); setError(err.message) })
  }, [salon.slug, serviceId, staffId, date])

  async function confirm(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api(`/public/salons/${salon.slug}/bookings`, {
        method: 'POST',
        body: { serviceId, staffId, date, time, ...details },
      })
      setResult(r)
      // Show the confirmation (it can be below the screen on a phone).
      setTimeout(() => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
      onDone?.()
    } catch (err) {
      setError(err.message)
      if (err.status === 409) setTime('')
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    const link = `${window.location.origin}/b/${result.manageToken}`
    const b = result.booking
    return (
      <div className="stack booking-done">
        <h2>✓ {t.successTitle}</h2>
        <p style={{ margin: 0 }}>
          <strong>{b.service.name}</strong> · {t.days[weekdayOf(b.start.date)]} {b.start.date} · {b.start.time}
          <br />
          {t.with} {b.staff.name} · {euro(b.priceCents)} · {t.payInSalon}
        </p>
        <p className="small" style={{ margin: 0 }}>{t.successText}</p>
        <Link className="btn salon-btn" to={`/b/${result.manageToken}`}>{t.manage}</Link>
        <code className="small" style={{ wordBreak: 'break-all' }}>{link}</code>
      </div>
    )
  }

  if (!service) {
    return (
      <div className="stack">
        <h2>{t.chooseService}</h2>
        <div className="service-list">
          {services.map((s) => (
            <button key={s.id} type="button" className="service-item" onClick={() => setServiceId(s.id)}>
              <span>
                <strong>{s.name}</strong>
                {s.description && <span className="small muted service-item__desc">{s.description}</span>}
              </span>
              <span className="service-item__meta">
                {euro(s.priceCents)}
                <span className="small muted">{s.durationMinutes} {t.min}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <form className="stack" onSubmit={confirm}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ marginBottom: 0 }}>{service.name}</h2>
          <span className="muted">{euro(service.priceCents)} · {service.durationMinutes} {t.min}</span>
        </div>
        <button type="button" className="btn btn--plain btn--small" onClick={() => { setServiceId(null); setError('') }}>
          ← {t.back}
        </button>
      </div>

      {doers.length > 1 && (
        <label className="field">
          {t.chooseStaff}
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="any">{t.anyone}</option>
            {doers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}

      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>{t.chooseDay}</strong>
        <DateStrip value={date} onChange={setDate} openDays={openDays} maxDays={salon.maxDaysAhead} t={t} />
        <span className="small muted">{t.days[weekdayOf(date)]}, {date}</span>
      </div>

      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>{t.chooseTime}</strong>
        {slots === null ? (
          <span className="muted">{t.loading}</span>
        ) : slots.length === 0 ? (
          <span className="muted">{t.noTimes}</span>
        ) : (
          <div className="slots">
            {slots.map((s) => (
              <button type="button" key={s.time} className="slot" aria-pressed={time === s.time} onClick={() => setTime(s.time)}>
                {s.time}
              </button>
            ))}
          </div>
        )}
      </div>

      {time && (
        <div className="stack">
          <strong>{t.yourDetails}</strong>
          <label className="field">{t.name}<input value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} required maxLength={80} autoComplete="name" /></label>
          <label className="field">{t.phone}<input value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} required type="tel" placeholder="+389 70 123 456" autoComplete="tel" /></label>
          <label className="field">{t.email}<input value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} type="email" autoComplete="email" /></label>
          <label className="check small">
            <input type="checkbox" checked={details.marketingConsent} onChange={(e) => setDetails({ ...details, marketingConsent: e.target.checked })} />
            {t.marketing}
          </label>
        </div>
      )}

      {error && <div className="alert">{error}</div>}
      {time && (
        <button className="btn salon-btn" disabled={busy}>
          {busy ? t.booking : `${t.confirm} · ${time}`}
        </button>
      )}
    </form>
  )
}
