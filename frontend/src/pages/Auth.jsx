// Sign up (a new salon + its owner) and sign in (owner, staff or admin).
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'

function AuthLayout({ title, children, footer }) {
  return (
    <main className="auth">
      <div className="auth__box">
        <Link to="/">
          <img className="auth__logo" src="/logo-light.svg" alt="Ora home" />
        </Link>
        <div className="card stack">
          <h1 style={{ fontSize: '1.75rem' }}>{title}</h1>
          {children}
        </div>
        <p className="small" style={{ textAlign: 'center' }}>
          {footer}
        </p>
      </div>
    </main>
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
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/auth/register', { method: 'POST', body: values })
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
      title="Create your salon page"
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <p className="muted" style={{ margin: 0 }}>
        14 days free. No card needed. You'll set up services, team and design in the next steps.
      </p>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          Salon name
          <input {...bind('salonName')} required maxLength={80} placeholder="Studio Nails" autoComplete="organization" />
        </label>
        <label className="field">
          Your name
          <input {...bind('ownerName')} required maxLength={80} autoComplete="name" />
        </label>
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
          City
          <input {...bind('city')} maxLength={60} placeholder="Tetovo" />
        </label>
        <label className="field">
          Password
          <input {...bind('password')} type="password" required minLength={8} autoComplete="new-password" />
          <small>At least 8 characters.</small>
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn" disabled={busy}>
          {busy ? 'Creating…' : 'Create my salon'}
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
      title="Sign in"
      footer={
        <>
          New to Ora? <Link to="/register">Create your salon page</Link>
        </>
      }
    >
      <p className="muted small" style={{ margin: 0 }}>
        For salon owners and their team. Clients don't need an account: they book on the salon's page.
      </p>
      {params.get('next') && <div className="alert alert--info small">Please sign in to open that page.</div>}
      <form className="stack" onSubmit={submit}>
        <label className="field">
          Email
          <input {...bind('email')} type="email" required autoComplete="email" />
        </label>
        <label className="field">
          Password
          <input {...bind('password')} type="password" required autoComplete="current-password" />
        </label>
        {error && <div className="alert">{error}</div>}
        <button className="btn" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  )
}
