import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import './Landing.css'

// Ora's own landing page (for salon owners). Brand rules: docs/brand-book.md
function Landing() {
  const { user } = useAuth()
  return (
    <main className="landing">
      <img className="landing__logo" src="/logo-light.svg" alt="Ora" width="330" height="200" />

      <h1 className="landing__tagline">Your salon, booked.</h1>

      <ul className="landing__translations">
        <li lang="sq">Sallonin tënd, i rezervuar.</li>
        <li lang="mk">Твојот салон, закажан.</li>
      </ul>

      <p className="landing__pitch">
        Ora gives every beauty salon its own branded online booking page, so clients book in 30 seconds and get a
        WhatsApp reminder, without the owner answering DMs all day.
      </p>

      <div className="row" style={{ justifyContent: 'center' }}>
        {user && (
          <Link className="btn" to={user.home}>
            Go to my page
          </Link>
        )}
        <Link className={user ? "btn btn--secondary" : "btn"} to="/register">
          Create your salon page
        </Link>
        {!user && (
          <Link className="btn btn--secondary" to="/login">
            Sign in
          </Link>
        )}
      </div>

      <p className="landing__footer">
        14 days free · For hair, nails, lashes and barbers in Kosovo and North Macedonia.
      </p>
    </main>
  )
}

export default Landing
