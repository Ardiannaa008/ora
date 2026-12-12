// Services & prices (rule 7: only the owner changes these).
// Suggestions come from the salon's types (hair, nails, ...), so a hair salon never sees "Gel nails".
import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { api, euro } from '../../api.js'
import { categoryList } from '../../categories.js'

const empty = { name: '', price: '', durationMinutes: 60, description: '' }

function Services() {
  const { salon, reload } = useOutletContext()
  const [params] = useSearchParams()
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState('')
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  const types = categoryList(salon.categories)
  const example = types[0]?.services[0] ?? { name: 'Your service', price: 15, duration: 60 }
  const existing = new Set(salon.services.map((s) => s.name.trim().toLowerCase()))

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

  // One click: add a suggested service with a typical price (the owner can edit it after).
  async function addSuggestion(s) {
    setError('')
    setAdding(s.name)
    try {
      await api('/owner/services', { method: 'POST', body: { name: s.name, price: String(s.price), durationMinutes: s.duration } })
      await reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setAdding('')
    }
  }

  function edit(s) {
    setEditingId(s.id)
    setForm({ name: s.name, price: String(s.priceCents / 100), durationMinutes: s.durationMinutes, description: s.description ?? '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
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
        <div>
          <span className="eyebrow">Your menu</span>
          <h1>Services &amp; prices</h1>
        </div>
      </div>

      {types.length > 0 && !editingId && (
        <div className="card stack">
          <div>
            <h2>Quick add</h2>
            <p className="muted small" style={{ margin: 0 }}>
              Typical services for {types.map((t) => t.label.toLowerCase()).join(', ')}. Click to add, then adjust the price if needed.
              {' '}<Link to="/dashboard/page">Change salon type</Link>
            </p>
          </div>
          {types.map((t) => (
            <div key={t.id} className="stack" style={{ gap: '0.5rem' }}>
              {types.length > 1 && <span className="eyebrow">{t.label}</span>}
              <div className="suggest-grid">
                {t.services.map((s) => {
                  const added = existing.has(s.name.toLowerCase())
                  return (
                    <button key={s.name} type="button" className="suggest" disabled={added || adding === s.name} onClick={() => addSuggestion(s)}>
                      <span>
                        <strong style={{ fontWeight: 500 }}>{s.name}</strong>
                        <span className="small muted" style={{ display: 'block' }}>€{s.price} · {s.duration} min</span>
                      </span>
                      <span className="suggest__plus" aria-hidden="true">{added ? '✓' : '+'}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <form className="card stack" onSubmit={save}>
        <h2>{editingId ? 'Edit service' : 'Add your own service'}</h2>
        <div className="row" style={{ gap: '1rem', alignItems: 'flex-start' }}>
          <label className="field grow">
            Name
            <input value={form.name} onChange={set('name')} required maxLength={80} placeholder={example.name} />
          </label>
          <label className="field" style={{ width: '8rem' }}>
            Price (€)
            <input value={form.price} onChange={set('price')} required inputMode="decimal" placeholder={String(example.price)} />
          </label>
          <label className="field" style={{ width: '9rem' }}>
            Duration (min)
            <input type="number" min={5} max={600} step={5} value={form.durationMinutes} onChange={set('durationMinutes')} required />
          </label>
        </div>
        <label className="field">
          Short description <small>Optional, shown under the name on your page.</small>
          <input value={form.description} onChange={set('description')} maxLength={300} placeholder="What's included" />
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

      <div className="card stack">
        <h2>Your services</h2>
        {salon.services.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No services yet. Use Quick add above or add your own.</p>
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
                      <strong style={{ fontWeight: 500 }}>{s.name}</strong>
                      {s.description && <div className="small muted">{s.description}</div>}
                    </td>
                    <td>{euro(s.priceCents)}</td>
                    <td>{s.durationMinutes} min</td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button className="btn btn--plain btn--small" onClick={() => edit(s)}>Edit</button>
                      <button className="btn btn--plain btn--small" onClick={() => remove(s)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          New services are assigned to you automatically. Choose who does what under <Link to="/dashboard/team">Team</Link>.
        </p>
      </div>
    </div>
  )
}

export default Services
