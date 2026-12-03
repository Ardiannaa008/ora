// The salon's opening hours.
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../../api.js'
import { WeekEditor } from '../../components/WeekEditor.jsx'

function Hours() {
  const { salon, reload } = useOutletContext()
  const [week, setWeek] = useState(salon.openingHours.map((h) => ({ weekday: h.weekday, from: h.opensAt, to: h.closesAt })))
  const [message, setMessage] = useState(null)

  async function save() {
    setMessage(null)
    try {
      await api('/owner/opening-hours', {
        method: 'PUT',
        body: { days: week.map((d) => ({ weekday: d.weekday, opensAt: d.from, closesAt: d.to })) },
      })
      await reload()
      setMessage({ ok: true, text: 'Opening hours saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Opening hours</h1>
      </div>
      <div className="card stack">
        <p className="muted" style={{ margin: 0 }}>
          Clients can only book inside these hours, and only when a team member is working (see <strong>Team</strong>).
        </p>
        <WeekEditor value={week} onChange={setWeek} />
        {message && <div className={`alert ${message.ok ? 'alert--ok' : ''}`}>{message.text}</div>}
        <div>
          <button className="btn" onClick={save}>Save opening hours</button>
        </div>
      </div>
    </div>
  )
}

export default Hours
