// Staff pages: "My day" (my own bookings: done / no-show / cancel, add a walk-in) and "My time off".
// Staff only see THEIR bookings; the back end filters every query by the signed-in user.
import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { addDays, api, DAY_NAMES, euro, todayString, weekdayOf } from '../../api.js'
import { useAuth } from '../../auth.jsx'

const STATUS_LABEL = { confirmed: 'Confirmed', done: 'Done', no_show: 'No-show', cancelled: 'Cancelled' }
const SOURCE_LABEL = { online: 'Online', walk_in: 'Walk-in', phone: 'Phone' }

export function StaffLayout() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/staff/me').then(setMe).catch((err) => setError(err.message))
  }, [])

  async function logout() {
    await signOut()
    navigate('/')
  }

  return (
    <div className="dash">
      <aside className="dash__side">
        <div className="dash__brand">
          <span style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
            <img src="/icon-light.svg" alt="" />
            <span className="dash__salon">{me?.salon.name ?? user.salon?.name}</span>
          </span>
        </div>
        <nav className="dash__nav" aria-label="Staff">
          <NavLink to="/staff" end>My day</NavLink>
          <NavLink to="/staff/time-off">My time off</NavLink>
          {user.role === 'owner' && <NavLink to="/dashboard">Owner dashboard</NavLink>}
        </nav>
        <div className="dash__side-footer stack" style={{ marginTop: '1rem', gap: '0.5rem' }}>
          <span className="small" style={{ opacity: 0.8 }}>Signed in as {user.name}</span>
          <button className="btn btn--plain btn--small" style={{ color: 'var(--cream)' }} onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="dash__main">
        {error ? <div className="alert">{error}</div> : <Outlet context={{ me }} />}
      </main>
    </div>
  )
}

function AddWalkIn({ date, onAdded, onClose }) {
  const [services, setServices] = useState(null)
  const [form, setForm] = useState({ serviceId: '', date, time: '', clientName: '', clientPhone: '', source: 'walk_in' })
  const [slots, setSlots] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/staff/services')
      .then((r) => {
        setServices(r.services)
        setForm((f) => ({ ...f, serviceId: r.services[0]?.id ?? '' }))
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    if (!form.serviceId || !form.date) return
    setSlots(null)
    api(`/staff/slots?serviceId=${form.serviceId}&date=${form.date}`)
      .then((r) => setSlots(r.slots))
      .catch((err) => { setSlots([]); setError(err.message) })
  }, [form.serviceId, form.date])

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value, ...(name === 'serviceId' || name === 'date' ? { time: '' } : {}) }))

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!form.time) return setError('Please choose a free time.')
    try {
      await api('/staff/bookings', { method: 'POST', body: form })
      onAdded(form.date)
    } catch (err) {
      setError(err.message)
    }
  }

  if (services === null) return <div className="card muted">Loading…</div>
  if (services.length === 0) {
    return <div className="card alert alert--info">You don't have any services yet. Ask the salon owner to add them to your profile.</div>
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2 style={{ fontSize: '1.2rem' }}>Add a walk-in or phone booking</h2>
      <div className="row">
        <label className="field grow">
          Service
          <select value={form.serviceId} onChange={set('serviceId')} required>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min, {euro(s.priceCents)})</option>)}
          </select>
        </label>
        <label className="field">Date<input type="date" value={form.date} onChange={set('date')} required /></label>
      </div>
      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>My free times</strong>
        {slots === null ? (
          <span className="muted">Loading…</span>
        ) : slots.length === 0 ? (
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
        <label className="field grow">Client phone<input value={form.clientPhone} onChange={set('clientPhone')} required type="tel" placeholder="+389 70 123 456" /></label>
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

export function MyDay() {
  const [date, setDate] = useState(todayString())
  const [bookings, setBookings] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      setBookings((await api(`/staff/bookings?from=${date}&days=1`)).bookings)
    } catch (err) {
      setBookings([])
      setError(err.message)
    }
  }, [date])

  useEffect(() => {
    setBookings(null)
    load()
  }, [load])

  async function setStatus(b, status) {
    if (status === 'cancelled' && !confirm(`Cancel ${b.client.name}'s booking at ${b.start.time}?`)) return
    setError('')
    try {
      await api(`/staff/bookings/${b.id}`, { method: 'PATCH', body: { status } })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const active = bookings?.filter((b) => b.status !== 'cancelled') ?? []

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>My day</h1>
        {!adding && <button className="btn" onClick={() => setAdding(true)}>+ Add walk-in</button>}
      </div>
      {adding && (
        <AddWalkIn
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
            {date !== todayString() && <button className="btn btn--plain btn--small" onClick={() => setDate(todayString())}>Today</button>}
          </div>
          <span className="muted">{DAY_NAMES[weekdayOf(date)]} · {active.length} booking{active.length === 1 ? '' : 's'}</span>
        </div>
        {error && <div className="alert">{error}</div>}
        {bookings === null ? (
          <p className="muted">Loading…</p>
        ) : bookings.length === 0 ? (
          <p className="muted">No bookings for you on this day.</p>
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
                      <strong>{b.client.name}</strong>
                      <div className="small"><a href={`tel:${b.client.phone}`}>{b.client.phone}</a></div>
                    </td>
                    <td>
                      {b.service.name}
                      <div className="small muted">{euro(b.priceCents)} · {SOURCE_LABEL[b.source]}</div>
                    </td>
                    <td><span className={`pill pill--${b.status}`}>{STATUS_LABEL[b.status]}</span></td>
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

export function MyTimeOff() {
  const today = todayString()
  const [blocks, setBlocks] = useState(null)
  const [form, setForm] = useState({ startDate: today, startTime: '12:00', endDate: today, endTime: '13:00', reason: '' })
  const [error, setError] = useState('')
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  const load = useCallback(async () => {
    try {
      setBlocks((await api('/staff/time-blocks')).timeBlocks)
    } catch (err) {
      setBlocks([])
      setError(err.message)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api('/staff/time-blocks', { method: 'POST', body: form })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(id) {
    await api(`/staff/time-blocks/${id}`, { method: 'DELETE' })
    await load()
  }

  return (
    <div className="stack">
      <div className="dash__header"><h1>My time off</h1></div>
      <form className="card stack" onSubmit={add}>
        <p className="muted small" style={{ margin: 0 }}>Clients can't book you during these times. Existing bookings are not changed.</p>
        <div className="row">
          <label className="field">From<input type="date" value={form.startDate} onChange={set('startDate')} required /></label>
          <label className="field"><span>&nbsp;</span><input type="time" value={form.startTime} onChange={set('startTime')} required /></label>
          <label className="field">Until<input type="date" value={form.endDate} onChange={set('endDate')} required /></label>
          <label className="field"><span>&nbsp;</span><input type="time" value={form.endTime} onChange={set('endTime')} required /></label>
        </div>
        <label className="field">Reason <small>(optional)</small><input value={form.reason} onChange={set('reason')} maxLength={80} placeholder="Lunch, day off, holiday…" /></label>
        {error && <div className="alert">{error}</div>}
        <div><button className="btn btn--secondary">Block this time</button></div>
      </form>
      <div className="card">
        {blocks === null ? (
          <p className="muted">Loading…</p>
        ) : blocks.length === 0 ? (
          <p className="muted">No time off planned.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <tbody>
                {blocks.map((b) => (
                  <tr key={b.id}>
                    <td>{b.start.date} {b.start.time} → {b.end.date} {b.end.time}</td>
                    <td className="muted">{b.reason}</td>
                    <td><button className="btn btn--plain btn--small" onClick={() => remove(b.id)}>Remove</button></td>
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
