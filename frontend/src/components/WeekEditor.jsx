// Edit a week of hours: each day open/closed with a from-to time.
// value: [{ weekday, from, to }] (days not in the list are closed)
import { DAY_NAMES, WEEK_ORDER } from '../api.js'

export function WeekEditor({ value, onChange, closedLabel = 'Closed' }) {
  const byDay = Object.fromEntries(value.map((d) => [d.weekday, d]))

  function setDay(weekday, patch) {
    const current = byDay[weekday]
    let next
    if (patch === null) next = value.filter((d) => d.weekday !== weekday)
    else if (current) next = value.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d))
    else next = [...value, { weekday, from: '09:00', to: '17:00', ...patch }]
    onChange(next)
  }

  return (
    <div className="week">
      {WEEK_ORDER.map((weekday) => {
        const day = byDay[weekday]
        return (
          <div className="week__row" key={weekday}>
            <label className="check">
              <input type="checkbox" checked={Boolean(day)} onChange={(e) => setDay(weekday, e.target.checked ? {} : null)} />
              {DAY_NAMES[weekday]}
            </label>
            {day ? (
              <div className="week__times">
                <input type="time" value={day.from} onChange={(e) => setDay(weekday, { from: e.target.value })} aria-label={`${DAY_NAMES[weekday]} from`} />
                <span>–</span>
                <input type="time" value={day.to} onChange={(e) => setDay(weekday, { to: e.target.value })} aria-label={`${DAY_NAMES[weekday]} until`} />
              </div>
            ) : (
              <span className="muted">{closedLabel}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
