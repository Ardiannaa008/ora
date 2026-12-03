// Bookings: one day at a time. Mark done / no-show / cancel, add walk-in or phone bookings.
import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { addDays, api, DAY_NAMES, euro, todayString, weekdayOf } from '../../api.js'

const STATUS_LABEL = { confirmed: 'Confirmed', done: 'Done', no_show: 'No-show', cancelled: 'Cancelled' }
const SOURCE_LABEL = { online: 'Online', walk_in: 'Walk-in', phone: 'Phone' }

function AddBooking({ salon, staff, date, onAdded, onClose }) {
  const [form, setForm] = useState({
    serviceId: salon.services[0]?.id ?? '',
    staffId: '',
    date,
    time: '',
    clientName: '',
    clientPhone: '',
    source: 'walk_in',
  })
  const [slots, setSlots] = useState([])
  const [error, setError] = useState('')
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value, ...(name !== 'time' && name !== 'clientName' && name !== 'clientPhone' ? { time: '' } : {}) }))

  useEffect(() => {
    if (!form.serviceId || !form.date) return
    const q = new URLSearchParams({ serviceId: form.serviceId, date: form.date, ...(form.staffId ? { staffId: form.staffId } : {}) })
    api(`/owner/slots?${q}`).then((r) => setSlots(r.slots)).catch((err) => setError(err.message))
  }, [form.serviceId, form.staffId, form.date])

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!form.time) return setError('Please choose a time.')
    try {
      await api('/owner/bookings', { method: 'POST', body: form })
      onAdded(form.date)
    } catch (err) {
      setError(err.message)
    }
  }

  const doers = staff.filter((s) => s.serviceIds.includes(form.serviceId))

  return (
    <form className="card stack" onSubmit={submit}>
      <h2 style={{ fontSize: '1.2rem' }}>Add a booking</h2>
      <div className="row">
        <label className="field grow">
          Service
          <select value={form.serviceId} onChange={set('serviceId')} required>
            {salon.services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</option>)}
          </select>
        </label>
        <label className="field grow">
          With
          <select value={form.staffId} onChange={set('staffId')}>
            <option value="">Anyone available</option>
            {doers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="field">Date<input type="date" value={form.date} onChange={set('date')} required /></label>
      </div>
      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>Free times</strong>
        {slots.length === 0 ? (
          <span className="muted">No free times on this day.</span>
        ) : (
          <div className="slots">
            {slots.map((s) => (
              <button type="button" key={s.time} className="slot" aria-pressed={form.time === s.time} onClick={() => setForm((f) => ({ ...f, time: s.time }))}>
                {s.time}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="row">
        <label className="field grow">Client name<input value={form.clientName} onChange={set('clientName')} required maxLength={80} /></label>
        <label className="field grow">Client phone<input value={form.clientPhone} onChange={set('clientPhone')} required type="tel" /></label>
        <label className="field">
          Came by
          <select value={form.source} onChange={set('source')}>
            <option value="walk_in">Walk-in</option>
            <option value="phone">Phone call</option>
          </select>
        </label>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="row">
        <button className="btn">Add booking</button>
        <button type="button" className="btn btn--plain" onClick={onClose}>Cancel</button>
      </div>
    </form>
  )
}

function Calendar() {
  const { salon } = useOutletContext()
  const [date, setDate] = useState(todayString())
  const [bookings, setBookings] = useState(null)
  const [staff, setStaff] = useState([])
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const r = await api(`/owner/bookings?from=${date}&days=1`)
    setBookings(r.bookings)
  }, [date])

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [load])
  useEffect(() => {
    api('/owner/staff').then((r) => setStaff(r.staff))
  }, [])

  async function setStatus(b, status) {
    if (status === 'cancelled' && !confirm(`Cancel ${b.client.name}'s booking at ${b.start.time}?`)) return
    setError('')
    try {
      await api(`/owner/bookings/${b.id}`, { method: 'PATCH', body: { status } })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const active = bookings?.filter((b) => b.status !== 'cancelled') ?? []
  const revenue = active.filter((b) => b.status !== 'no_show').reduce((sum, b) => sum + b.priceCents, 0)
  const isToday = date === todayString()

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Bookings</h1>
        {!adding && salon.services.length > 0 && <button className="btn" onClick={() => setAdding(true)}>+ Add booking</button>}
      </div>

      {adding && (
        <AddBooking
          salon={salon}
          staff={staff}
          date={date}
          onAdded={(d) => { setAdding(false); setDate(d); load() }}
          onClose={() => setAdding(false)}
        />
      )}

      <div className="card stack">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            <button className="btn btn--secondary btn--small" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">←</button>
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 'auto' }} aria-label="Date" />
            <button className="btn btn--secondary btn--small" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">→</button>
            {!isToday && <button className="btn btn--plain btn--small" onClick={() => setDate(todayString())}>Today</button>}
          </div>
          <span className="muted">
            {DAY_NAMES[weekdayOf(date)]} · {active.length} booking{active.length === 1 ? '' : 's'} · {euro(revenue)}
          </span>
        </div>

        {error && <div className="alert">{error}</div>}
        {!bookings ? (
          <p className="muted">Loading…</p>
        ) : bookings.length === 0 ? (
          <p className="muted">No bookings on this day.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} style={{ opacity: b.status === 'cancelled' ? 0.55 : 1 }}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <strong>{b.start.time}</strong>
                      <div className="small muted">until {b.end.time}</div>
                    </td>
                    <td>
                      <strong>{b.client.name}</strong>{' '}
                      {b.client.noShowCount > 0 && <span className="pill pill--no_show">{b.client.noShowCount} no-show</span>}
                      <div className="small"><a href={`tel:${b.client.phone}`}>{b.client.phone}</a></div>
                    </td>
                    <td>
                      {b.service.name}
                      <div className="small muted">{b.staff.name} · {euro(b.priceCents)} · {SOURCE_LABEL[b.source]}</div>
                    </td>
                    <td>
                      <span className={`pill pill--${b.status}`}>{STATUS_LABEL[b.status]}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {b.status === 'confirmed' && (
                        <>
                          <button className="btn btn--plain btn--small" onClick={() => setStatus(b, 'done')}>Done</button>
                          <button className="btn btn--plain btn--small" onClick={() => setStatus(b, 'no_show')}>No-show</button>
                          <button className="btn btn--plain btn--small" onClick={() => setStatus(b, 'cancelled')}>Cancel</button>
                        </>
                      )}
                      {(b.status === 'done' || b.status === 'no_show') && (
                        <button className="btn btn--plain btn--small" onClick={() => setStatus(b, 'confirmed')}>Undo</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Calendar
