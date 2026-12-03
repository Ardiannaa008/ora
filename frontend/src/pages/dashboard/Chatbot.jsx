// Chat box & FAQ: turn the chat on/off, write questions and answers, and try the chat.
import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../../api.js'
import { ChatPanel } from '../../components/ChatWidget.jsx'
import { AiSettings } from '../../components/AiSettings.jsx'

function FaqRow({ faq, onSaved }) {
  const [question, setQuestion] = useState(faq.question)
  const [answer, setAnswer] = useState(faq.answer)
  const [error, setError] = useState('')
  const changed = question !== faq.question || answer !== faq.answer

  async function save() {
    setError('')
    try {
      await api(`/owner/faqs/${faq.id}`, { method: 'PUT', body: { question, answer } })
      onSaved()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove() {
    if (!confirm('Delete this question?')) return
    await api(`/owner/faqs/${faq.id}`, { method: 'DELETE' })
    onSaved()
  }

  return (
    <div className="stack" style={{ gap: '0.4rem', borderBottom: '1px solid var(--line)', paddingBottom: '1rem' }}>
      <input value={question} onChange={(e) => setQuestion(e.target.value)} aria-label="Question" maxLength={200} />
      <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Answer" rows={2} maxLength={800} />
      {error && <div className="alert">{error}</div>}
      <div className="row">
        {changed && <button className="btn btn--small" onClick={save}>Save</button>}
        <button className="btn btn--plain btn--small" onClick={remove}>Delete</button>
      </div>
    </div>
  )
}

function Chatbot() {
  const { salon, setSalon, reload } = useOutletContext()
  const [status, setStatus] = useState(null)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')

  const loadStatus = () => api('/owner/chat-status').then(setStatus)
  useEffect(() => {
    loadStatus()
  }, [])

  async function toggle() {
    const { salon: updated } = await api('/owner/salon', { method: 'PUT', body: { chatbotEnabled: !salon.chatbotEnabled } })
    setSalon(updated)
  }

  async function add(e) {
    e.preventDefault()
    setError('')
    try {
      await api('/owner/faqs', { method: 'POST', body: { question, answer } })
      setQuestion('')
      setAnswer('')
      await reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="stack">
      <div className="dash__header">
        <h1>Chat box &amp; FAQ</h1>
      </div>

      <div className="card stack">
        <label className="check" style={{ fontWeight: 500 }}>
          <input type="checkbox" checked={salon.chatbotEnabled} onChange={toggle} />
          Show a chat box on my booking page
        </label>
        <p className="muted small" style={{ margin: 0 }}>
          Clients ask about prices, opening hours, cancelling or your FAQ, in Albanian, Macedonian or English, and get an
          answer right away. It only uses the information you entered, and it never books or changes appointments.
        </p>
        {status && (
          <div className="alert alert--info small">
            {status.mode === 'ai' ? (
              <>Mode: <strong>AI</strong> ({status.model}). Answers are written by Claude from your salon's information.</>
            ) : (
              <>
                Mode: <strong>free answers</strong>. The chat box recognises common questions and answers from your
                services, hours, rules and FAQ. AI answers can be switched on by the Ora team.
              </>
            )}
          </div>
        )}
      </div>

      <AiSettings onChanged={loadStatus} />

      <div className="card stack">
        <h2 style={{ fontSize: '1.2rem' }}>Frequently asked questions</h2>
        <p className="muted small" style={{ margin: 0 }}>
          Shown on your page and used by the chat box. Tip: write the question the way clients ask it.
        </p>
        {salon.faqs.map((f) => <FaqRow key={f.id} faq={f} onSaved={reload} />)}
        <form className="stack" onSubmit={add} style={{ gap: '0.5rem' }}>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Do you accept cards?" required maxLength={200} aria-label="New question" />
          <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Yes, we accept cash and cards in the salon." required rows={2} maxLength={800} aria-label="New answer" />
          {error && <div className="alert">{error}</div>}
          <div><button className="btn btn--secondary">+ Add question</button></div>
        </form>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: '1.2rem' }}>Try your chat box</h2>
        {salon.chatbotEnabled ? (
          <div style={{ border: '1px solid var(--line)', borderRadius: '1rem', overflow: 'hidden', height: '26rem' }}>
            <ChatPanel slug={salon.slug} salonName={salon.name} lang="en" showMode />
          </div>
        ) : (
          <p className="muted">Turn the chat box on to try it.</p>
        )}
      </div>
    </div>
  )
}

export default Chatbot
