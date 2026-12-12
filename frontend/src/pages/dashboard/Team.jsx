// Team: who works when, and who does which service. Plus time off (breaks, days off).
import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api, todayString } from '../../api.js'
import { WeekEditor } from '../../components/WeekEditor.jsx'

const toWeek = (hours) => hours.map((h) => ({ weekday: h.weekday, from: h.startsAt, to: h.endsAt }))
const fromWeek = (week) => week.map((d) => ({ weekday: d.weekday, startsAt: d.from, endsAt: d.to }))

function MemberCard({ member, services, onSaved, onRemoved }) {
  const isNew = !member.id
  const [name, setName] = useState(member.name)
  const [phone, setPhone] = useState(member.phone ?? '')
  const [serviceIds, setServiceIds] = useState(member.serviceIds)
  const [week, setWeek] = useState(toWeek(member.workingHours))
  const [loginEmail, setLoginEmail] = useState(member.role === 'owner' ? '' : member.email ?? '')
  const [loginPassword, setLoginPassword] = useState('')
  const [message, setMessage] = useState(null)

  const toggle = (id) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  async function save() {
    setMessage(null)
    try {
      const body = { name, phone, serviceIds, workingHours: fromWeek(week), email: loginEmail, password: loginPassword }
      if (isNew) await api('/owner/staff', { method: 'POST', body })
      else await api(`/owner/staff/${member.id}`, { method: 'PUT', body })
      setMessage({ ok: true, text: 'Saved.' })
      setLoginPassword('')
      onSaved()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  async function removeLogin() {
    if (!confirm(`Take away ${member.name}'s login? They will be signed out.`)) return
    try {
      await api(`/owner/staff/${member.id}`, { method: 'PUT', body: { name, phone, serviceIds, workingHours: fromWeek(week), removeLogin: true } })
      setLoginEmail('')
      onSaved()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  async function remove() {
    if (!confirm(`Remove ${member.name} from the team?`)) return
    try {
      await api(`/owner/staff/${member.id}`, { method: 'DELETE' })
      onRemoved()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  return (
    <div className="card stack">
      <div className="row">
        <label className="field grow">
          Name {member.role === 'owner' && <small>(you)</small>}
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
        </label>
        <label className="field grow">
          Phone <small>(optional)</small>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" />
        </label>
      </div>
      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>Services they do</strong>
        {services.length === 0 && <span className="muted small">Add services first.</span>}
        <div className="row">
          {services.map((s) => (
            <label key={s.id} className="check">
              <input type="checkbox" checked={serviceIds.includes(s.id)} onChange={() => toggle(s.id)} />
              {s.name}
            </label>
          ))}
        </div>
      </div>
      <div className="stack" style={{ gap: '0.4rem' }}>
        <strong>Working hours</strong>
        <WeekEditor value={week} onChange={setWeek} closedLabel="Not working" />
      </div>
      {member.role !== 'owner' && (
        <div className="stack" style={{ gap: '0.4rem' }}>
          <strong>
            Login for this person {member.canLogIn ? <span className="pill pill--done">can sign in</span> : <span className="pill">no login</span>}
          </strong>
          <small className="muted">
            Optional. With a login they see and manage only their own bookings (not prices, clients or settings).
          </small>
          <div className="row">
            <label className="field grow">
              Email
              <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} autoComplete="off" />
            </label>
            <label className="field grow">
              {member.canLogIn ? 'New password (leave empty to keep)' : 'Password'}
              <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} minLength={8} autoComplete="new-password" />
              <small>At least 8 characters. Give it to them in person.</small>
            </label>
          </div>
          {member.canLogIn && (
            <div><button type="button" className="btn btn--plain btn--small" onClick={removeLogin}>Remove login</button></div>
          )}
        </div>
      )}
      {message && <div className={`alert ${message.ok ? 'alert--ok' : ''}`}>{message.text}</div>}
      <div className="row">
        <button className="btn" onClick={save}>{isNew ? 'Add to team' : 'Save'}</button>
        {!isNew && member.role !== 'owner' && (
          <button className="btn btn--danger btn--small" onClick={remove}>Remove</button>
        )}
      </div>
    </div>
  )
}

function TimeOff({ staff }) {
  const [blocks, setBlocks] = useState([])
  const today = todayString()
  const [form, setForm] = useState({ userId: '', startDate: today, startTime: '12:00', endDate: today, endTime: '13:00', reason: '' })
  const [error, setError] = useState('')
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  const load = useCallback(async () => setBlocks((await api('/owner/time-blocks')).timeBlocks), [])
  useEffect(() => {
    load()
  }, [load])

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api('/owner/time-blocks', { method: 'POST', body: { ...form, userId: form.userId || staff[0]?.id } })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(id) {
    await api(`/owner/time-blocks/${id}`, { method: 'DELETE' })
    await load()
  }

  return (
    <div className="card stack">
      <h2 style={{ fontSize: '1.2rem' }}>Time off &amp; breaks</h2>
      <p className="muted small" style={{ margin: 0 }}>Clients can't book these times. Existing bookings are not changed.</p>
      <form className="stack" onSubmit={add}>
        <div className="row">
          <label className="field grow">
            Who
            <select value={form.userId || staff[0]?.id || ''} onChange={set('userId')}>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="field grow">
            Reason <small>(optional)</small>
            <input value={form.reason} onChange={set('reason')} placeholder="Lunch, day off, holiday…" maxLength={80} />
          </label>
        </div>
        <div className="row">
          <label className="field">From<input type="date" value={form.startDate} onChange={set('startDate')} required /></label>
          <label className="field"><span>&nbsp;</span><input type="time" value={form.startTime} onChange={set('startTime')} required /></label>
          <label className="field">Until<input type="date" value={form.endDate} onChange={set('endDate')} required /></label>
          <label className="field"><span>&nbsp;</span><input type="time" value={form.endTime} onChange={set('endTime')} required /></label>
        </div>
        {error && <div className="alert">{error}</div>}
        <div><button className="btn btn--secondary">Block this time</button></div>
      </form>
      {blocks.length > 0 && (
        <div className="table-wrap">
          <table>
            <tbody>
              {blocks.map((b) => (
                <tr key={b.id}>
                  <td>{b.staffName}</td>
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
  )
}

function Team() {
  const { salon } = useOutletContext()
  const [staff, setStaff] = useState(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => setStaff((await api('/owner/staff')).staff), [])
  useEffect(() => {
    load()
  }, [load])

  if (!staff) return <p className="muted">Loading…</p>

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Team</h1>
        {!adding && <button className="btn btn--secondary" onClick={() => setAdding(true)}>+ Add team member</button>}
      </div>
      {adding && (
        <MemberCard
          member={{ name: '', phone: '', serviceIds: [], workingHours: [], role: 'staff' }}
          services={salon.services}
          onSaved={() => { setAdding(false); load() }}
        />
      )}
      {staff.map((m) => (
        <MemberCard key={m.id} member={m} services={salon.services} onSaved={load} onRemoved={load} />
      ))}
      <TimeOff staff={staff} />
    </div>
  )
}

export default Team
