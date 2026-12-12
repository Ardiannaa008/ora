// Sign up (a new salon + its owner) and sign in (owner, staff or admin).
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { CATEGORIES } from '../categories.js'

// Split layout: brand panel on the left (desktop), form on the right.
function AuthLayout({ eyebrow, title, intro, children, footer }) {
  return (
    <div className="auth-split">
      <aside className="auth-split__brand">
        <Link to="/" aria-label="Ora home">
          <img src="/logo-on-dark.svg" alt="Ora" />
        </Link>
        <div>
          <h2>Your salon, booked.</h2>
          <ul>
            <li>Your own branded booking page</li>
            <li>Clients book in 30 seconds, no account</li>
            <li>You stay in control of every booking</li>
            <li>Shqip · Македонски · English</li>
          </ul>
        </div>
        <p className="small" style={{ opacity: 0.6, margin: 0 }}>Sallonin tënd, i rezervuar. · Твојот салон, закажан.</p>
      </aside>
      <main className="auth-split__form">
        <div className="auth-split__inner stack" style={{ gap: '1.5rem' }}>
          <Link to="/" aria-label="Ora home">
            <img className="auth-split__logo-mobile" src="/logo-light.svg" alt="Ora" />
          </Link>
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1 style={{ marginTop: '0.35rem' }}>{title}</h1>
            {intro && <p className="muted" style={{ margin: 0 }}>{intro}</p>}
          </div>
          {children}
          <p className="small muted" style={{ margin: 0 }}>{footer}</p>
        </div>
      </main>
    </div>
  )
}

// Keeps form state in one object: { salonName: "...", email: "...", ... }
function useForm(initial) {
  const [values, setValues] = useState(initial)
  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  })
  return [values, bind]
}

export function Register() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const [values, bind] = useForm({ salonName: '', ownerName: '', email: '', phone: '', city: '', password: '' })
  const [categories, setCategories] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const toggle = (id) => setCategories((list) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id]))

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (categories.length === 0) return setError('Please choose what your salon offers (at least one).')
    setBusy(true)
    try {
      await api('/auth/register', { method: 'POST', body: { ...values, categories } })
      await refresh()
      navigate('/dashboard/services?welcome=1')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="14 days free · no card needed"
      title="Create your salon page"
      intro="Set up your services, team and design right after this step."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="stack" onSubmit={submit} style={{ gap: '1.15rem' }}>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: '0.6rem' }}>
          <legend className="field" style={{ padding: 0, marginBottom: '0.6rem' }}>
            What does your salon offer?
            <small>Choose one or more. We'll suggest services to match.</small>
          </legend>
          <div className="chips" role="group" aria-label="Salon type">
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" className="chip" aria-pressed={categories.includes(c.id)} onClick={() => toggle(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field">
          Salon name
          <input {...bind('salonName')} required maxLength={80} placeholder="e.g. Studio Bella" autoComplete="organization" />
        </label>
        <div className="row" style={{ gap: '1rem' }}>
          <label className="field grow">
            Your name
            <input {...bind('ownerName')} required maxLength={80} autoComplete="name" />
          </label>
          <label className="field grow">
            City
            <input {...bind('city')} maxLength={60} placeholder="Tetovo" />
          </label>
        </div>
        <label className="field">
          Email
          <input {...bind('email')} type="email" required autoComplete="email" />
        </label>
        <label className="field">
          Salon phone number
          <input {...bind('phone')} type="tel" required placeholder="+389 70 123 456" autoComplete="tel" />
          <small>Clients see it when they need to call you.</small>
        </label>
        <label className="field">
          Password
          <input {...bind('password')} type="password" required minLength={8} autoComplete="new-password" />
          <small>At least 8 characters.</small>
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn--lg" disabled={busy}>
          {busy ? 'Creating…' : 'Create my salon page'}
        </button>
      </form>
    </AuthLayout>
  )
}

export function Login() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refresh } = useAuth()
  const [values, bind] = useForm({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { user } = await api('/auth/login', { method: 'POST', body: values })
      await refresh()
      // Back to the page they wanted (only paths inside Ora), otherwise their role's home.
      const next = params.get('next')
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : user.home, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in"
      intro="For salon owners and their team. Clients don't need an account: they book on the salon's page."
      footer={
        <>
          New to Ora? <Link to="/register">Create your salon page</Link>
        </>
      }
    >
      {params.get('next') && <div className="alert alert--info">Please sign in to open that page.</div>}
      <form className="stack" onSubmit={submit} style={{ gap: '1.15rem' }}>
        <label className="field">
          Email
          <input {...bind('email')} type="email" required autoComplete="email" />
        </label>
        <label className="field">
          Password
          <input {...bind('password')} type="password" required autoComplete="current-password" />
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn btn--lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  )
}
