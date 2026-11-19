import { formatDate, formatNumber, FREQUENCIES } from '../api.js'

export default function ActivityCard({ a, children }) {
  const place = [a.location_name, a.suburb, a.city].filter(Boolean).join(', ')
  return (
    <div className={`card activity ${a.activity_type}`}>
      <div>
        <span className={`tag ${a.activity_type}`}>{a.activity_type === 'feeding' ? 'Feeding' : 'Giving'}</span>{' '}
        <span className="tag">{FREQUENCIES[a.frequency]}</span>
        {a.is_public === false && <> <span className="tag">Private</span></>}
      </div>
      <div className="qty">{formatNumber(a.quantity)} {a.unit}</div>
      <div>{a.what}</div>
      <div className="muted">📍 {place}</div>
      <div className="muted" style={{ fontSize: '0.88rem' }}>
        {a.frequency === 'once' ? formatDate(a.activity_date) : `Since ${formatDate(a.activity_date)}`}
        {a.people_reached ? ` · ${formatNumber(a.people_reached)} people reached` : ''}
        {a.by_name ? ` · by ${a.by_name}` : ''}
      </div>
      {children}
    </div>
  )
}
