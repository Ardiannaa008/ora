// Platform admin (Ardiana): all salons, with the option to pause a salon that hasn't paid (rule 11).
// No client personal data here: only counts (rules-and-flows.md, Platform admin role).
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api.js'
import { useAuth } from '../../auth.jsx'

const STATUS_HELP = {
  trial: 'Trial (14 days free)',
  active: 'Active (paid)',
  paused: 'Paused: "call us" instead of online booking',
  suspended: 'Suspended',
}

function Admin() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await api('/admin/salons'))
    } catch (err) {
      setError(err.message)
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function setStatus(salon, subscriptionStatus) {
    setError('')
    setNotice('')
    try {
      await api(`/admin/salons/${salon.id}`, { method: 'PATCH', body: { subscriptionStatus } })
      setNotice(`${salon.name}: ${STATUS_HELP[subscriptionStatus]}.`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <main className="dash__main" style={{ margin: '0 auto' }}>
      <div className="dash__header">
        <div className="row">
          <img src="/icon-light.svg" alt="" style={{ width: '2.25rem', borderRadius: '0.6rem' }} />
          <h1 style={{ margin: 0 }}>Ora admin</h1>
        </div>
        <div className="row">
          <span className="small muted">Signed in as {user.name}</span>
          <button className="btn btn--secondary btn--small" onClick={async () => { await signOut(); navigate('/') }}>Sign out</button>
        </div>
      </div>

      {error && <div className="alert" style={{ marginBottom: '1rem' }}>{error}</div>}
      {notice && <div className="alert alert--ok" style={{ marginBottom: '1rem' }}>{notice}</div>}

      {!data ? (
        !error && <p className="muted">Loading…</p>
      ) : (
        <div className="stack">
          <div className="row">
            {[
              ['Salons', data.stats.salons],
              ['Published pages', data.stats.published],
              ['Bookings (all time)', data.stats.bookings],
              ['AI cost this month', `$${data.stats.aiCostThisMonthUsd.toFixed(2)}`],
            ].map(([label, value]) => (
              <div key={label} className="card grow">
                <div className="small muted">{label}</div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem' }}>{value}</div>
              </div>
            ))}
          </div>

          <div className="card">
            {data.salons.length === 0 ? (
              <p className="muted">No salons yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Salon</th><th>Team / services</th><th>Bookings</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {data.salons.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                          <div className="small"><a href={`/${s.slug}`} target="_blank" rel="noreferrer">/{s.slug}</a> {s.published ? '' : '(not published)'}</div>
                          <div className="small muted">{s.city} · {s.phone}</div>
                        </td>
                        <td>{s.counts.team} / {s.counts.services}</td>
                        <td>{s.counts.bookings}</td>
                        <td>
                          <select value={s.subscriptionStatus} onChange={(e) => setStatus(s, e.target.value)} aria-label={`Status of ${s.name}`}>
                            {Object.entries(STATUS_HELP).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                          {s.trialEndsAt && s.subscriptionStatus === 'trial' && (
                            <div className="small muted">Trial ends {s.trialEndsAt.slice(0, 10)}</div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="small muted" style={{ marginBottom: 0 }}>
              Paused or suspended salons keep all their bookings; their page shows "Online booking is paused, call us".
            </p>
          </div>
        </div>
      )}
    </main>
  )
}

export default Admin
