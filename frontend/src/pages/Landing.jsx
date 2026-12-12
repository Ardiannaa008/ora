// Ora's own landing page (for salon owners). Brand rules: docs/brand-book.md.
// Tone: warm, clear, confident; promise only what Ora really does.
import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { CATEGORIES } from '../categories.js'
import './Landing.css'

const FEATURES = [
  {
    title: 'Your brand, your page',
    text: 'Your logo, colours and photos on your own link, like ora-booking.com/your-salon. Put it in your Instagram bio.',
  },
  {
    title: 'Clients book in 30 seconds',
    text: 'They pick a service, a person and a free time. Name and phone, no account, no app to download.',
  },
  {
    title: 'You stay in control',
    text: 'Your rules for cancelling, breaks and booking limits. Every booking lands in your calendar first.',
  },
  {
    title: 'Speaks your clients’ language',
    text: 'Shqip, Македонски and English, with a chat box that answers prices and hours for you.',
  },
]

const STEPS = [
  ['Sign up', 'Tell us what your salon offers. It takes two minutes.'],
  ['Add your services', 'Pick from suggestions for your salon type, set your prices and team.'],
  ['Share your link', 'Clients book themselves. You get back to the chair.'],
]

// A small static preview of a salon booking page, drawn with HTML (no image needed).
function PhonePreview() {
  return (
    <div className="phone" aria-hidden="true">
      <div className="phone__screen">
        <div className="phone__hero">
          <span className="phone__logo">B</span>
          <strong>Studio Bella</strong>
          <span className="phone__meta">Hair · Nails · Brows</span>
        </div>
        <div className="phone__card">
          <span className="phone__label">Choose a time · Tue 15</span>
          <div className="phone__slots">
            {['10:00', '10:30', '11:15', '12:00', '14:30', '16:00'].map((t, i) => (
              <span key={t} className={i === 2 ? 'is-on' : ''}>{t}</span>
            ))}
          </div>
          <div className="phone__service">
            <span>Gel polish</span>
            <span>€15 · 45 min</span>
          </div>
          <span className="phone__cta">Confirm booking · 11:15</span>
        </div>
      </div>
      <div className="phone__note">
        <span className="phone__dot" /> New booking: Arta, Tue 11:15
      </div>
    </div>
  )
}

function Landing() {
  const { user } = useAuth()
  return (
    <div className="lp">
      <header className="lp-nav">
        <Link to="/" className="lp-nav__logo" aria-label="Ora home">
          <img src="/logo-light.svg" alt="Ora" />
        </Link>
        <nav className="lp-nav__links">
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
          {user ? (
            <Link className="btn btn--small" to={user.home}>Go to my page</Link>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link className="btn btn--small btn--dark" to="/register">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="lp-hero">
        <div className="lp-hero__text">
          <span className="eyebrow">Online booking for beauty salons</span>
          <h1>Your salon, booked.</h1>
          <p className="lp-hero__pitch">
            Ora gives every salon its own branded booking page, so clients book in 30 seconds, without you
            answering DMs all day.
          </p>
          <div className="row">
            <Link className="btn btn--lg" to={user ? user.home : '/register'}>
              {user ? 'Go to my page' : 'Create your salon page'}
            </Link>
            <Link className="btn btn--lg btn--secondary" to="/studio-ora-demo">See a demo salon</Link>
          </div>
          <p className="lp-hero__trust">14 days free · No commission · Set up in one afternoon</p>
        </div>
        <PhonePreview />
      </section>

      <section className="lp-types">
        <span className="eyebrow">Made for every kind of salon</span>
        <div className="lp-types__list">
          {CATEGORIES.map((c) => <span key={c.id}>{c.label}</span>)}
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-section__head">
          <span className="eyebrow">Why salons choose Ora</span>
          <h2>Less time on the phone. More time with clients.</h2>
        </div>
        <div className="lp-features">
          {FEATURES.map((f, i) => (
            <article key={f.title} className="lp-feature">
              <span className="lp-feature__num">0{i + 1}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-how" id="how">
        <div className="lp-section__head">
          <span className="eyebrow">How it works</span>
          <h2>Live this afternoon.</h2>
        </div>
        <ol className="lp-steps">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="lp-steps__n">{i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-section" id="pricing">
        <div className="lp-section__head">
          <span className="eyebrow">Pricing</span>
          <h2>Simple monthly price. No commission, ever.</h2>
        </div>
        <div className="lp-prices">
          <article className="lp-price">
            <h3>Start</h3>
            <p className="lp-price__amount">€15<span>/month</span></p>
            <ul>
              <li>Your branded booking page</li>
              <li>Up to 2 team members</li>
              <li>Unlimited bookings</li>
              <li>Chat box with your FAQ</li>
            </ul>
            <Link className="btn btn--secondary" to="/register">Start free for 14 days</Link>
          </article>
          <article className="lp-price lp-price--featured">
            <span className="pill">Most salons</span>
            <h3>Salon</h3>
            <p className="lp-price__amount">€29<span>/month</span></p>
            <ul>
              <li>Everything in Start</li>
              <li>Up to 8 team members</li>
              <li>Your own domain (coming soon)</li>
              <li>Monthly report (coming soon)</li>
            </ul>
            <Link className="btn" to="/register">Start free for 14 days</Link>
          </article>
        </div>
        <p className="muted small" style={{ textAlign: 'center', marginTop: '1.25rem' }}>
          Setup by us in your salon: €49 one-off, free for our first 10 founding salons.
        </p>
      </section>

      <section className="lp-cta">
        <h2>Your clients book themselves. You get back to the chair.</h2>
        <Link className="btn btn--lg" to={user ? user.home : '/register'}>{user ? 'Go to my page' : 'Create your salon page'}</Link>
      </section>

      <footer className="lp-footer">
        <img src="/logo-light.svg" alt="Ora" />
        <p>
          Your salon, booked. · <span lang="sq">Sallonin tënd, i rezervuar.</span> · <span lang="mk">Твојот салон, закажан.</span>
        </p>
        <p className="small">For hair, nails, brows, lashes and barbers in Kosovo and North Macedonia.</p>
      </footer>
    </div>
  )
}

export default Landing
