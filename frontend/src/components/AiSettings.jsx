// AI settings: API key, model, monthly budget and per-visitor / per-salon limits.
// Only shown when the site runs on the developer's own computer (the server decides).
import { useEffect, useState } from 'react'
import { api } from '../api.js'

const usd = (n) => `$${n < 1 && n > 0 ? n.toFixed(4) : n.toFixed(2)}`

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function nextMonthName(month) {
  const m = Number(month.slice(5, 7)) // 1–12
  return MONTHS[m % 12]
}

export function AiSettings({ onChanged }) {
  const [settings, setSettings] = useState(null)
  const [apiKey, setApiKey] = useState('')
  const [form, setForm] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  function load(s) {
    setSettings(s)
    if (s.available) {
      setForm({
        model: s.model,
        budgetUsd: String(s.budgetUsd),
        perVisitorHour: String(s.perVisitorHour),
        perVisitorDay: String(s.perVisitorDay),
        perSalonDay: String(s.perSalonDay),
      })
    }
  }

  useEffect(() => {
    api('/owner/ai-settings').then(load)
  }, [])

  async function run(action) {
    setBusy(true)
    setResult(null)
    try {
      if (action !== 'test') {
        const body = action === 'remove' ? { removeKey: true } : { ...form, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }
        load(await api('/owner/ai-settings', { method: 'PUT', body }))
        setApiKey('')
        onChanged?.()
        if (action === 'remove') return setResult({ ok: true, message: 'Key removed. The chat box now uses free answers.' })
        if (action === 'saveLimits') return setResult({ ok: true, message: 'Budget and limits saved.' })
      }
      setResult(await api('/owner/ai-settings/test', { method: 'POST' }))
    } catch (err) {
      setResult({ ok: false, message: err.message })
    } finally {
      setBusy(false)
    }
  }

  if (!settings?.available || !form) return null
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))
  const { spend, budgetUsd } = settings
  const percent = budgetUsd > 0 ? Math.min(100, (spend.costUsd / budgetUsd) * 100) : 100

  return (
    <div className="card stack">
      <h2 style={{ fontSize: '1.2rem' }}>AI settings <span className="pill">only on your computer</span></h2>
      <p className="muted small" style={{ margin: 0 }}>
        Get a key at <a href="https://console.anthropic.com" target="_blank" rel="noreferrer">console.anthropic.com</a> →
        Settings → API keys. It's saved in <code>backend/.env</code> (never uploaded to GitHub) and is never shown here again.
        AI answers cost a little per message; without a key the chat box uses free answers.
      </p>

      {/* 1. Key and model */}
      <label className="field">
        API key {settings.hasKey && <small>Saved key ends in {settings.keyHint}. Paste a new one to replace it.</small>}
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={settings.hasKey ? '•••••••••••••••• (saved)' : 'sk-ant-...'}
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <label className="field">
        Model
        <select value={form.model} onChange={set('model')}>
          {settings.models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </label>

      {/* 2. Budget */}
      <div className="stack" style={{ gap: '0.5rem', borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
        <strong>Monthly budget</strong>
        <div className="row" style={{ gap: '0.5rem' }}>
          <span>$</span>
          <input type="number" min={0} max={1000} step="0.5" value={form.budgetUsd} onChange={set('budgetUsd')} style={{ width: '7rem' }} aria-label="Monthly budget in dollars" />
          <span className="muted small">per month, for all salons together (0 = AI off)</span>
        </div>
        <div className="budget-bar" aria-hidden="true">
          <div className="budget-bar__fill" style={{ width: `${percent}%`, background: spend.budgetReached ? '#b3261e' : 'var(--plum)' }} />
        </div>
        <span className="small">
          Spent in {spend.month}: <strong>{usd(spend.costUsd)}</strong> of {usd(budgetUsd)} · {spend.aiAnswers} AI answer{spend.aiAnswers === 1 ? '' : 's'}
        </span>
        {spend.budgetReached && budgetUsd > 0 && (
          <div className="alert small">
            Budget reached: the chat box uses free answers until 1 {nextMonthName(spend.month)}, or until you raise the budget.
          </div>
        )}
        <small className="muted">
          Ora stops <em>before</em> an answer could go over the budget. Costs are estimates from Anthropic's token counts. For an
          extra safety net, also set a spend limit in console.anthropic.com → Settings → Limits.
        </small>
      </div>

      {/* 3. Limits */}
      <div className="stack" style={{ gap: '0.5rem', borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
        <strong>Limits per client and per salon</strong>
        <small className="muted">After a limit, that client still gets free answers. They are not blocked.</small>
        <div className="row">
          <label className="field">
            Per client, per hour
            <input type="number" min={1} max={1000} value={form.perVisitorHour} onChange={set('perVisitorHour')} style={{ width: '7rem' }} />
          </label>
          <label className="field">
            Per client, per day
            <input type="number" min={1} max={10000} value={form.perVisitorDay} onChange={set('perVisitorDay')} style={{ width: '7rem' }} />
          </label>
          <label className="field">
            Per salon, per day
            <input type="number" min={1} max={100000} value={form.perSalonDay} onChange={set('perSalonDay')} style={{ width: '7rem' }} />
          </label>
        </div>
        <small className="muted">AI answers. A "client" is one internet address (phone or computer).</small>
      </div>

      {result && <div className={`alert ${result.ok ? 'alert--ok' : ''}`}>{result.ok ? '✓ ' : ''}{result.message}</div>}
      <div className="row">
        <button className="btn" disabled={busy || (!apiKey.trim() && !settings.hasKey)} onClick={() => run('save')}>
          {busy ? 'Checking…' : 'Save & test connection'}
        </button>
        <button className="btn btn--secondary" disabled={busy} onClick={() => run('saveLimits')}>Save budget &amp; limits</button>
        {settings.hasKey && (
          <>
            <button className="btn btn--plain" disabled={busy} onClick={() => run('test')}>Test again</button>
            <button className="btn btn--plain" disabled={busy} onClick={() => run('remove')}>Remove key</button>
          </>
        )}
      </div>
    </div>
  )
}
