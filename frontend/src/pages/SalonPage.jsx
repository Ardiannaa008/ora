// A salon's public booking page (ora-booking.com/<slug>), in the salon's own colours.
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, euro, WEEK_ORDER } from '../api.js'
import { LangSwitch, useLang } from '../i18n.jsx'
import { salonTheme } from '../theme.js'
import { categoryLabels } from '../categories.js'
import { BookingFlow } from '../components/BookingFlow.jsx'
import { ChatWidget } from '../components/ChatWidget.jsx'
import './SalonPage.css'

function SalonPage() {
  const { slug } = useParams()
  const [lang, setLang, t] = useLang()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [serviceId, setServiceId] = useState(null)
  const bookingRef = useRef(null)

  useEffect(() => {
    api(`/public/salons/${slug}`)
      .then((d) => {
        setData(d)
        document.title = `${d.salon.name} · ${t.book}`
      })
      .catch((err) => setError(err.message))
  }, [slug]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <main className="auth">
        <div className="card stack" style={{ maxWidth: '26rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.5rem' }}>{error}</h1>
          <a href="/">ora-booking.com</a>
        </div>
      </main>
    )
  }
  if (!data) return <main className="auth muted">{t.loading}</main>

  const { salon, services, openingHours, faqs } = data
  const hoursByDay = Object.fromEntries(openingHours.map((h) => [h.weekday, h]))
  const address = [salon.address, salon.city].filter(Boolean).join(', ')

  function pickService(id) {
    setServiceId(id)
    bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="salon" style={salonTheme(salon)}>
      {!salon.published && <div className="salon__preview">{t.preview}</div>}
      <header className="salon__hero" style={salon.coverPhotoUrl ? { backgroundImage: `linear-gradient(rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.55)), url(${salon.coverPhotoUrl})` } : undefined}>
        <div className="salon__hero-inner">
          <LangSwitch lang={lang} setLang={setLang} />
          {salon.logoUrl ? (
            <img className="salon__logo" src={salon.logoUrl} alt="" />
          ) : (
            <span className="salon__logo salon__logo--letter" aria-hidden="true">{salon.name.charAt(0)}</span>
          )}
          {salon.categories && <span className="salon__types">{categoryLabels(salon.categories)}</span>}
          <h1>{salon.name}</h1>
          {salon.description && <p className="salon__desc">{salon.description}</p>}
          <div className="row" style={{ justifyContent: 'center' }}>
            <a className="btn salon-btn" href="#book">{t.book}</a>
            <a className="btn salon-btn--ghost" href={`tel:${salon.phone}`}>{t.call} {salon.phone}</a>
          </div>
          {(address || salon.instagram) && (
            <p className="small salon__contact">
              {address}
              {address && salon.instagram && ' · '}
              {salon.instagram && <a href={`https://instagram.com/${salon.instagram}`} target="_blank" rel="noreferrer">@{salon.instagram}</a>}
            </p>
          )}
        </div>
      </header>

      <main className="salon__main">
        <section id="book" ref={bookingRef} className="card salon__card">
          {salon.paused ? (
            <div className="stack">
              <h2>{t.paused}</h2>
              <a className="btn salon-btn" href={`tel:${salon.phone}`}>{t.call} {salon.phone}</a>
            </div>
          ) : (
            <BookingFlow data={data} t={t} initialServiceId={serviceId} />
          )}
        </section>

        <div className="salon__grid">
          <section className="card salon__card">
            <h2>{t.services}</h2>
            <ul className="price-list">
              {services.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => pickService(s.id)}>
                    <span>{s.name} <span className="small muted">· {s.durationMinutes} {t.min}</span></span>
                    <strong>{euro(s.priceCents)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card salon__card">
            <h2>{t.hours}</h2>
            <ul className="hours-list">
              {WEEK_ORDER.map((d) => (
                <li key={d}>
                  <span>{t.days[d]}</span>
                  <span>{hoursByDay[d] ? `${hoursByDay[d].opensAt}–${hoursByDay[d].closesAt}` : t.closed}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {faqs.length > 0 && (
          <section className="card salon__card">
            <h2>{t.faq}</h2>
            {faqs.map((f) => (
              <details key={f.id} className="faq">
                <summary>{f.question}</summary>
                <p>{f.answer}</p>
              </details>
            ))}
          </section>
        )}

        <footer className="salon__footer small">
          <a href="/">Booking by <strong>ora</strong></a>
        </footer>
      </main>

      {salon.chatbotEnabled && <ChatWidget slug={salon.slug} salonName={salon.name} lang={lang} />}
    </div>
  )
}

export default SalonPage
