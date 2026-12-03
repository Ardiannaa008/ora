// Clients: the salon's own list (rule 12: export any time), no-show blocks (rule 5).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api.js'

function Clients() {
  const [clients, setClients] = useState(null)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => setClients((await api('/owner/clients')).clients), [])
  useEffect(() => {
    load()
  }, [load])

  async function unblock(c) {
    await api(`/owner/clients/${c.id}`, { method: 'PATCH', body: { blockedOnline: false } })
    await load()
  }

  if (!clients) return <p className="muted">Loading…</p>
  const q = search.trim().toLowerCase()
  const shown = clients.filter((c) => !q || c.name.toLowerCase().includes(q) || c.phone.includes(q))

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Clients</h1>
        <a className="btn btn--secondary" href="/api/owner/clients/export.csv">Download list (CSV)</a>
      </div>
      <div className="card stack">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or phone" aria-label="Search clients" />
        {shown.length === 0 ? (
          <p className="muted">{clients.length ? 'No matches.' : 'No clients yet. They appear here after their first booking.'}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Phone</th><th>Bookings</th><th>No-shows</th><th></th></tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {c.name}
                      {c.email && <div className="small muted">{c.email}</div>}
                    </td>
                    <td><a href={`tel:${c.phone}`}>{c.phone}</a></td>
                    <td>{c.bookings}</td>
                    <td>{c.noShowCount}</td>
                    <td>
                      {c.blockedOnline && (
                        <>
                          <span className="pill pill--no_show">Blocked online</span>{' '}
                          <button className="btn btn--plain btn--small" onClick={() => unblock(c)}>Unblock</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          Phone numbers are only used for booking messages. Clients who ticked the marketing box are marked in the CSV.
        </p>
      </div>
    </div>
  )
}

export default Clients
