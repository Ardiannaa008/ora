// Your page & design: details, link, colours, logo, cover photo, publish.
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api, textOn } from '../../api.js'
import { CATEGORIES } from '../../categories.js'

// What the salon offers (hair, nails, ...): drives service suggestions and shows on the page.
function SalonType({ salon, onSaved }) {
  const [selected, setSelected] = useState(salon.categories ? salon.categories.split(',') : [])
  const [message, setMessage] = useState(null)
  const toggle = (id) => setSelected((l) => (l.includes(id) ? l.filter((c) => c !== id) : [...l, id]))
  async function save() {
    setMessage(null)
    try {
      const { salon: updated } = await api('/owner/salon', { method: 'PUT', body: { categories: selected } })
      onSaved(updated)
      setMessage({ ok: true, text: 'Saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }
  return (
    <div className="card stack">
      <div>
        <h2>What does your salon offer?</h2>
        <p className="muted small" style={{ margin: 0 }}>Shown on your page, and used for service suggestions.</p>
      </div>
      <div className="chips" role="group" aria-label="Salon type">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={selected.includes(c.id)} onClick={() => toggle(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {message && <div className={`alert ${message.ok ? 'alert--ok' : ''}`}>{message.text}</div>}
      <div><button className="btn btn--secondary" onClick={save}>Save salon type</button></div>
    </div>
  )
}

function ImageUpload({ kind, label, url, onDone }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function upload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const { salon } = await api(`/owner/salon/images/${kind}`, { method: 'POST', form })
      onDone(salon)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
      e.target.value = ''
    }
  }

  async function remove() {
    const { salon } = await api(`/owner/salon/images/${kind}`, { method: 'DELETE' })
    onDone(salon)
  }

  return (
    <div className="stack" style={{ gap: '0.4rem' }}>
      <strong>{label}</strong>
      {url && (
        <img
          src={url}
          alt=""
          style={{
            maxHeight: kind === 'logo' ? '5rem' : '9rem',
            maxWidth: '100%',
            objectFit: 'cover',
            borderRadius: '0.6rem',
            border: '1px solid var(--line)',
            alignSelf: 'flex-start',
          }}
        />
      )}
      <div className="row">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} disabled={busy} style={{ maxWidth: '18rem' }} />
        {url && <button type="button" className="btn btn--plain btn--small" onClick={remove}>Remove</button>}
      </div>
      <small className="muted">PNG, JPG or WebP, up to 3 MB.</small>
      {error && <div className="alert">{error}</div>}
    </div>
  )
}

function PageDesign() {
  const { salon, setSalon } = useOutletContext()
  const [form, setForm] = useState({
    name: salon.name,
    slug: salon.slug,
    description: salon.description ?? '',
    address: salon.address ?? '',
    city: salon.city ?? '',
    phone: salon.phone,
    instagram: salon.instagram ?? '',
    primaryColor: salon.primaryColor ?? '#3D1E4F',
    accentColor: salon.accentColor ?? '#FF6B5B',
  })
  const [message, setMessage] = useState(null)
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function save(extra = {}) {
    setMessage(null)
    try {
      const { salon: updated } = await api('/owner/salon', { method: 'PUT', body: { ...form, ...extra } })
      setSalon(updated)
      setMessage({ ok: true, text: 'Saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    }
  }

  const pageUrl = `${window.location.origin}/${salon.slug}`

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Your page &amp; design</h1>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: '1.2rem' }}>{salon.published ? 'Your page is live 🎉' : 'Publish your page'}</h2>
        <p style={{ margin: 0 }}>
          Your link: <a href={`/${salon.slug}`} target="_blank" rel="noreferrer">{pageUrl}</a>
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          Put this link in your Instagram bio and share it on WhatsApp. Clients book without an account.
        </p>
        <div className="row">
          {salon.published ? (
            <button className="btn btn--secondary" onClick={() => save({ published: false })}>Unpublish</button>
          ) : (
            <button className="btn" onClick={() => save({ published: true })}>Publish my page</button>
          )}
          <a className="btn btn--plain" href={`/${salon.slug}`} target="_blank" rel="noreferrer">Preview ↗</a>
        </div>
      </div>

      <SalonType salon={salon} onSaved={setSalon} />

      <form className="card stack" onSubmit={(e) => { e.preventDefault(); save() }}>
        <h2 style={{ fontSize: '1.2rem' }}>Details</h2>
        <div className="row">
          <label className="field grow">Salon name<input value={form.name} onChange={set('name')} required maxLength={80} /></label>
          <label className="field grow">
            Link
            <input value={form.slug} onChange={set('slug')} required maxLength={40} pattern="[a-z0-9\-]+" />
            <small>{window.location.host}/{form.slug || '…'}</small>
          </label>
        </div>
        <label className="field">
          About your salon <small>(shown on your page and used by the chat box)</small>
          <textarea value={form.description} onChange={set('description')} rows={3} maxLength={600} placeholder="Nails and lashes in the centre of Tetovo. Friendly, clean and on time." />
        </label>
        <div className="row">
          <label className="field grow">Address<input value={form.address} onChange={set('address')} maxLength={160} /></label>
          <label className="field grow">City<input value={form.city} onChange={set('city')} maxLength={60} /></label>
        </div>
        <div className="row">
          <label className="field grow">Phone<input value={form.phone} onChange={set('phone')} type="tel" required /></label>
          <label className="field grow">Instagram<input value={form.instagram} onChange={set('instagram')} placeholder="studio.nails" maxLength={60} /></label>
        </div>

        <h2 style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}>Colours</h2>
        <div className="row">
          <label className="field">Main colour<input type="color" value={form.primaryColor} onChange={set('primaryColor')} /></label>
          <label className="field">Button colour<input type="color" value={form.accentColor} onChange={set('accentColor')} /></label>
          <div className="grow" style={{ borderRadius: '0.75rem', padding: '0.9rem', background: form.primaryColor, color: textOn(form.primaryColor) }}>
            <strong style={{ fontFamily: 'var(--font-heading)' }}>{form.name}</strong>
            <div style={{ marginTop: '0.5rem' }}>
              <span className="btn btn--small" style={{ background: form.accentColor, color: textOn(form.accentColor) }}>Book now</span>
            </div>
          </div>
        </div>
        <small className="muted">The text colour on buttons is chosen automatically so it's always easy to read.</small>

        {message && <div className={`alert ${message.ok ? 'alert--ok' : ''}`}>{message.text}</div>}
        <div><button className="btn">Save details</button></div>
      </form>

      <div className="card stack">
        <h2 style={{ fontSize: '1.2rem' }}>Logo &amp; cover photo</h2>
        <ImageUpload kind="logo" label="Logo" url={salon.logoUrl} onDone={setSalon} />
        <ImageUpload kind="cover" label="Cover photo (shown at the top of your page)" url={salon.coverPhotoUrl} onDone={setSalon} />
      </div>
    </div>
  )
}

export default PageDesign
