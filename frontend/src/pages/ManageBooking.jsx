// Flow 3: the client opens the link from their confirmation to cancel or change the time.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { addDays, api, euro, todayString, weekdayOf } from '../api.js'
import { LangSwitch, useLang } from '../i18n.jsx'
import { salonTheme } from '../theme.js'
import './SalonPage.css'

function ManageBooking() {
  const { token } = useParams()
  const [lang, setLang, t] = useLang()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [changing, setChanging] = useState(false)
  const [date, setDate] = useState(todayString(1))
  const [slots, setSlots] = useState(null)
  const [time, setTime] = useState('')

  useEffect(() => {
    api(`/public/bookings/${token}`).then(setData).catch((err) => setError(err.message))
  }, [token])

  useEffect(() => {
    if (!changing) return
    setSlots(null)
    setTime('')
    api(`/public/bookings/${token}/slots?date=${date}`).then((r) => setSlots(r.slots)).catch((err) => setError(err.message))
  }, [changing, date, token])

  async function cancel() {
    if (!confirm(t.cancelConfirm)) return
    setError('')
    try {
      setData(await api(`/public/bookings/${token}/cancel`, { method: 'POST' }))
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveTime() {
    setError('')
    try {
      setData(await api(`/public/bookings/${token}/reschedule`, { method: 'POST', body: { date, time } }))
      setChanging(false)
      setNotice(t.rescheduled)
    } catch (err) {
      setError(err.message)
    }
  }

  if (!data) {
    return <main className="auth">{error ? <div className="alert">{error}</div> : <span className="muted">{t.loading}</span>}</main>
  }

  const { booking: b, salon } = data
  return (
    <div className="salon" style={salonTheme(salon)}>
      <header className="salon__hero" style={{ paddingBottom: '4.75rem' }}>
        <div className="salon__hero-inner">
          <LangSwitch lang={lang} setLang={setLang} />
          {salon.logoUrl && <img className="salon__logo" src={salon.logoUrl} alt="" />}
          <h1 style={{ fontSize: '2rem' }}>{salon.name}</h1>
        </div>
      </header>
      <main className="salon__main">
        <section className="card salon__card stack">
          <h2>{t.yourBooking}</h2>
          <p style={{ margin: 0, fontSize: '1.1rem' }}>
            <strong>{b.service.name}</strong>
            <br />
            {t.days[weekdayOf(b.start.date)]} {b.start.date} · <strong>{b.start.time}</strong>
            <br />
            {t.with} {b.staff.name} · {euro(b.priceCents)}
          </p>
          {notice && <div className="alert alert--ok">{notice}</div>}
          {error && <div className="alert">{error}</div>}

          {b.status === 'cancelled' ? (
            <>
              <div className="alert alert--info">{t.cancelled}</div>
              <Link className="btn salon-btn" to={`/${salon.slug}`}>{t.bookAgain}</Link>
            </>
          ) : b.canChange ? (
            changing ? (
              <div className="stack">
                <div className="row">
                  <button className="btn btn--secondary btn--small" onClick={() => setDate(addDays(date, -1))} disabled={date <= todayString()}>←</button>
                  <input type="date" value={date} min={todayString()} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 'auto' }} />
                  <button className="btn btn--secondary btn--small" onClick={() => setDate(addDays(date, 1))}>→</button>
                </div>
                {slots === null ? (
                  <span className="muted">{t.loading}</span>
                ) : slots.length === 0 ? (
                  <span className="muted">{t.noTimes}</span>
                ) : (
                  <div className="slots">
                    {slots.map((s) => (
                      <button key={s.time} type="button" className="slot" aria-pressed={time === s.time} onClick={() => setTime(s.time)}>{s.time}</button>
                    ))}
                  </div>
                )}
                <div className="row">
                  <button className="btn salon-btn" disabled={!time} onClick={saveTime}>{t.saveNewTime}</button>
                  <button className="btn btn--plain" onClick={() => setChanging(false)}>{t.back}</button>
                </div>
              </div>
            ) : (
              <div className="row">
                <button className="btn salon-btn" onClick={() => { setChanging(true); setNotice('') }}>{t.reschedule}</button>
                <button className="btn btn--danger" onClick={cancel}>{t.cancelBooking}</button>
              </div>
            )
          ) : (
            b.status === 'confirmed' && (
              <>
                <div className="alert alert--info">{t.tooLate(salon.cancelWindowHours)}</div>
                <a className="btn salon-btn" href={`tel:${salon.phone}`}>{t.call} {salon.phone}</a>
              </>
            )
          )}
        </section>
      </main>
    </div>
  )
}

export default ManageBooking
