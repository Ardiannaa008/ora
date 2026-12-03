// Services & prices (rule 7: only the owner changes these).
import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { api, euro } from '../../api.js'

const empty = { name: '', price: '', durationMinutes: 60, description: '' }

function Services() {
  const { salon, reload } = useOutletContext()
  const [params] = useSearchParams()
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function save(e) {
    e.preventDefault()
    setError('')
    try {
      if (editingId) await api(`/owner/services/${editingId}`, { method: 'PUT', body: form })
      else await api('/owner/services', { method: 'POST', body: form })
      setForm(empty)
      setEditingId(null)
      await reload()
    } catch (err) {
      setError(err.message)
    }
  }

  function edit(s) {
    setEditingId(s.id)
    setForm({ name: s.name, price: String(s.priceCents / 100), durationMinutes: s.durationMinutes, description: s.description ?? '' })
  }

  async function remove(s) {
    if (!confirm(`Remove "${s.name}"? Existing bookings stay in the calendar.`)) return
    await api(`/owner/services/${s.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="stack">
      {params.get('welcome') && (
        <div className="alert alert--ok">
          <strong>Welcome to Ora!</strong> Your salon is created. Start by adding your services. Then check your team and
          opening hours, design your page, and publish it.
        </div>
      )}
      <div className="dash__header">
        <h1>Services &amp; prices</h1>
      </div>

      <form className="card stack" onSubmit={save}>
        <h2 style={{ fontSize: '1.2rem' }}>{editingId ? 'Edit service' : 'Add a service'}</h2>
        <div className="row">
          <label className="field grow">
            Name
            <input value={form.name} onChange={set('name')} required maxLength={80} placeholder="Gel nails" />
          </label>
          <label className="field" style={{ width: '8rem' }}>
            Price (€)
            <input value={form.price} onChange={set('price')} required inputMode="decimal" placeholder="15" />
          </label>
          <label className="field" style={{ width: '9rem' }}>
            Duration (min)
            <input type="number" min={5} max={600} step={5} value={form.durationMinutes} onChange={set('durationMinutes')} required />
          </label>
        </div>
        <label className="field">
          Short description <small>(optional)</small>
          <input value={form.description} onChange={set('description')} maxLength={300} placeholder="Includes shaping and cuticle care" />
        </label>
        {error && <div className="alert">{error}</div>}
        <div className="row">
          <button className="btn">{editingId ? 'Save changes' : 'Add service'}</button>
          {editingId && (
            <button type="button" className="btn btn--plain" onClick={() => { setEditingId(null); setForm(empty) }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card">
        {salon.services.length === 0 ? (
          <p className="muted">No services yet. Add your first one above.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Service</th><th>Price</th><th>Duration</th><th></th></tr>
              </thead>
              <tbody>
                {salon.services.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      {s.description && <div className="small muted">{s.description}</div>}
                    </td>
                    <td>{euro(s.priceCents)}</td>
                    <td>{s.durationMinutes} min</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn--plain btn--small" onClick={() => edit(s)}>Edit</button>
                      <button className="btn btn--plain btn--small" onClick={() => remove(s)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>
          New services are assigned to you automatically. Choose who does what under <strong>Team</strong>.
        </p>
      </div>
    </div>
  )
}

export default Services
