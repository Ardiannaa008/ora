// The owner's dashboard frame: menu on the side, the chosen page on the right.
// It loads the salon once and shares it with every page through the Outlet context.
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api } from '../../api.js'
import { useAuth } from '../../auth.jsx'

const MENU = [
  { to: '/dashboard', label: 'Bookings', end: true },
  { to: '/dashboard/services', label: 'Services & prices' },
  { to: '/dashboard/team', label: 'Team' },
  { to: '/dashboard/hours', label: 'Opening hours' },
  { to: '/dashboard/page', label: 'Your page & design' },
  { to: '/dashboard/rules', label: 'Booking rules' },
  { to: '/dashboard/chat', label: 'Chat box & FAQ' },
  { to: '/dashboard/clients', label: 'Clients' },
]

function DashboardLayout() {
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [salon, setSalon] = useState(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const { salon } = await api('/owner/salon')
      setSalon(salon)
    } catch (err) {
      if (err.status === 401 || err.status === 403) navigate('/login', { replace: true })
      else setError(err.message)
    }
  }, [navigate])

  useEffect(() => {
    reload()
  }, [reload])

  async function logout() {
    await signOut()
    navigate('/')
  }

  if (error) return <div className="auth"><div className="alert">{error}</div></div>
  if (!salon) return <div className="auth muted">Loading…</div>

  return (
    <div className="dash">
      <aside className="dash__side">
        <div className="dash__brand">
          <Link to="/dashboard" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', textDecoration: 'none' }}>
            <img src="/icon-light.svg" alt="" />
            <span className="dash__salon">{salon.name}</span>
          </Link>
        </div>
        <nav className="dash__nav" aria-label="Dashboard">
          {MENU.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="dash__side-footer stack" style={{ marginTop: '1rem', gap: '0.5rem' }}>
          <a className="btn btn--secondary btn--small" href={`/${salon.slug}`} target="_blank" rel="noreferrer">
            {salon.published ? 'Open my booking page ↗' : 'Preview my page ↗'}
          </a>
          <button className="btn btn--plain btn--small" style={{ color: 'var(--cream)' }} onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="dash__main">
        {!salon.published && (
          <div className="alert alert--info" style={{ marginBottom: '1rem' }}>
            Your booking page is not public yet. Add your services, then publish it under{' '}
            <Link to="/dashboard/page">Your page &amp; design</Link>.
          </div>
        )}
        <Outlet context={{ salon, setSalon, reload }} />
      </main>
    </div>
  )
}

export default DashboardLayout
