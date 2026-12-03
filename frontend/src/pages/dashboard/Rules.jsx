// Booking rules (rules-and-flows.md, rules 1, 3, 4, 5, 6), each with its allowed range.
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../../api.js'

const RULES = [
  { key: 'cancelWindowHours', label: 'Free cancellation until', unit: 'hours before', min: 2, max: 48, help: 'After that, clients must call you.' },
  { key: 'bufferMinutes', label: 'Break after each booking', unit: 'minutes', min: 0, max: 30, help: 'Time to clean up before the next client.' },
  { key: 'minHoursAhead', label: 'Book at least', unit: 'hours ahead', min: 0, max: 72, help: 'No surprise bookings in the next hour.' },
  { key: 'maxDaysAhead', label: 'Book at most', unit: 'days ahead', min: 1, max: 365 },
  { key: 'maxUpcomingPerClient', label: 'Upcoming bookings per client', unit: 'at most', min: 1, max: 10, help: 'Stops fake or spam bookings.' },
  { key: 'noShowLimit', label: 'Block online booking after', unit: 'no-shows', min: 1, max: 10, help: 'You can unblock a client under Clients.' },
]

function Rules() {
  const { salon, setSalon } = useOutletContext()
  const [values, setValues] = useState(Object.fromEntries(RULES.map((r) => [r.key, salon[r.key]])))
  const [message, setMessage] = useState(null)

  async function save(e) {
    e.preventDefault()
    setMessage(null)
    try {
      const { salon: updated } = await api('/owner/salon', { method: 'PUT', body: values })
      setSalon(updated)
      setMessage({ ok: true, text: 'Rules saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Booking rules</h1>
      </div>
      <form className="card stack" onSubmit={save}>
        <p className="muted" style={{ margin: 0 }}>You stay in control: Ora follows these rules for every online booking.</p>
        {RULES.map((r) => (
          <label key={r.key} className="field">
            {r.label}
            <div className="row" style={{ gap: '0.5rem' }}>
              <input
                type="number"
                min={r.min}
                max={r.max}
                value={values[r.key]}
                onChange={(e) => setValues((v) => ({ ...v, [r.key]: e.target.value }))}
                style={{ width: '6rem' }}
                required
              />
              <span>{r.unit}</span>
            </div>
            <small>{r.help ? `${r.help} ` : ''}Allowed: {r.min}–{r.max}.</small>
          </label>
        ))}
        {message && <div className={`alert ${message.ok ? 'alert--ok' : ''}`}>{message.text}</div>}
        <div><button className="btn">Save rules</button></div>
      </form>
    </div>
  )
}

export default Rules
