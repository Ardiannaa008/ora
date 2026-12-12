// Who is signed in, shared by every page. The back end decides (GET /api/auth/me);
// the front end only uses it to show the right pages and hide the others.
// Real protection is in the back end: hiding a page here is just for a nicer experience.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = still checking, null = signed out
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const { user } = await api('/auth/me')
      setUser(user)
      setError('')
      return user
    } catch (err) {
      setUser(null)
      setError(err.message)
      return null
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setUser(null)
  }, [])

  return <AuthContext.Provider value={{ user, error, refresh, signOut }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

// Shows the page only to signed-in users with one of these roles.
//   signed out  -> the sign-in page (and back here after signing in)
//   wrong role  -> a "no access" message with a link to their own home
export function RequireRole({ roles, children }) {
  const { user } = useAuth()
  const location = useLocation()
  if (user === undefined) return <div className="auth muted">Loading…</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!roles.includes(user.role)) return <NoAccess home={user.home} />
  return children
}

function NoAccess({ home }) {
  return (
    <main className="auth">
      <div className="card stack" style={{ maxWidth: '26rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem' }}>No access</h1>
        <p className="muted" style={{ margin: 0 }}>Your account can't open this page.</p>
        <Link className="btn" to={home}>Go to my page</Link>
      </div>
    </main>
  )
}
