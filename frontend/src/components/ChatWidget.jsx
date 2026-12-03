// The "Ask the salon" chat box: a floating button on the booking page that opens a chat panel.
import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { texts } from '../i18n.jsx'
import './ChatWidget.css'

// Why a free answer was used (shown only in the dashboard's test chat).
const FREE_REASON = {
  no_key: 'no API key',
  budget: 'monthly AI budget reached',
  visitor_limit: 'AI limit for this client reached',
  salon_limit: 'AI limit for this salon today reached',
  error: 'AI not reachable',
}

// showMode: in the dashboard, label each answer "AI" or "free answer" so the owner can test.
export function ChatPanel({ slug, salonName, lang, onClose, showMode = false }) {
  const t = texts(lang)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, busy])

  async function send(e) {
    e.preventDefault()
    const question = input.trim()
    if (!question || busy) return
    const next = [...messages, { role: 'user', content: question }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const { answer, mode, reason } = await api(`/public/salons/${slug}/chat`, { method: 'POST', body: { messages: next } })
      setMessages([...next, { role: 'assistant', content: answer, mode, reason }])
    } catch (err) {
      setMessages([...next, { role: 'assistant', content: err.status === 429 ? err.message : t.chatError }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="chat">
      <div className="chat__head">
        <div>
          <strong>{t.chatTitle}</strong>
          <div className="chat__sub">{salonName}</div>
        </div>
        {onClose && (
          <button type="button" className="chat__close" onClick={onClose} aria-label="Close chat">×</button>
        )}
      </div>
      <div className="chat__body" aria-live="polite">
        <div className="chat__msg chat__msg--bot">{t.chatHello}</div>
        {messages.map((m, i) => (
          <div key={i} className={`chat__msg chat__msg--${m.role === 'user' ? 'me' : 'bot'}`}>
            {m.content}
            {showMode && m.mode && (
              <div className="chat__mode">{m.mode === 'ai' ? 'Answered by AI' : `Free answer: ${FREE_REASON[m.reason] ?? 'no AI'}`}</div>
            )}
          </div>
        ))}
        {busy && <div className="chat__msg chat__msg--bot chat__typing">• • •</div>}
        <div ref={endRef} />
      </div>
      <form className="chat__form" onSubmit={send}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.chatPlaceholder} maxLength={500} aria-label={t.chatPlaceholder} />
        <button className="btn btn--small" disabled={busy || !input.trim()}>{t.send}</button>
      </form>
    </div>
  )
}

export function ChatWidget({ slug, salonName, lang }) {
  const [open, setOpen] = useState(false)
  const t = texts(lang)
  return (
    <>
      {open && (
        <div className="chat-pop">
          <ChatPanel slug={slug} salonName={salonName} lang={lang} onClose={() => setOpen(false)} />
        </div>
      )}
      {!open && (
        <button type="button" className="chat-fab" onClick={() => setOpen(true)}>
          <span aria-hidden="true">💬</span> {t.chatTitle}
        </button>
      )}
    </>
  )
}
