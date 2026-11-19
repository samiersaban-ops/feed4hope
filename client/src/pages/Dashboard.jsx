import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api, formatDate, formatZAR, formatNumber, ACCOUNT_TYPES, STATUS_LABELS } from '../api.js'
import { useAuth } from '../auth.jsx'
import ActivityCard from '../components/ActivityCard.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const location = useLocation()
  const [activities, setActivities] = useState(null)
  const [donations, setDonations] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/activities/mine'), api('/donations/mine')])
      .then(([a, d]) => { setActivities(a.activities); setDonations(d.donations) })
      .catch((e) => setError(e.message))
  }, [])

  const remove = async (id) => {
    if (!confirm('Delete this activity? This cannot be undone.')) return
    try {
      await api(`/activities/${id}`, { method: 'DELETE' })
      setActivities((list) => list.filter((a) => a.id !== id))
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <section>
      {location.state?.welcome && <div className="notice">Welcome to Feed4Hope! Your account is ready.</div>}
      {location.state?.saved && <div className="notice">Saved. Thank you for sharing what you're doing.</div>}
      {error && <div className="form-error">{error}</div>}

      <h1>Welcome, {user.account_type === 'individual' ? user.name.split(' ')[0] : user.name}</h1>
      <p className="muted">{ACCOUNT_TYPES[user.account_type]} account · {user.email}</p>

      <div className="section-head">
        <h2>My feeding &amp; giving</h2>
        <Link to="/activities/new" className="btn">+ Record activity</Link>
      </div>
      {activities === null ? (
        <p className="muted">Loading…</p>
      ) : activities.length === 0 ? (
        <div className="card center">
          <p>You haven't recorded anything yet.</p>
          <Link to="/activities/new" className="btn">Record your first activity</Link>
        </div>
      ) : (
        <div className="grid">
          {activities.map((a) => (
            <ActivityCard key={a.id} a={a}>
              <div className="actions" style={{ marginTop: '0.5rem' }}>
                <button className="btn danger small" onClick={() => remove(a.id)}>Delete</button>
              </div>
            </ActivityCard>
          ))}
        </div>
      )}

      <div className="section-head">
        <h2>My donations</h2>
        <Link to="/donate" className="btn orange">+ Donate</Link>
      </div>
      {donations === null ? (
        <p className="muted">Loading…</p>
      ) : donations.length === 0 ? (
        <div className="card center muted">No donations yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Reference</th><th>Date</th><th>Type</th><th>Details</th><th>Status</th></tr>
            </thead>
            <tbody>
              {donations.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.reference}</strong></td>
                  <td>{formatDate(d.created_at)}</td>
                  <td>{d.donation_kind === 'in_kind' ? 'In kind' : d.payment_method === 'card' ? 'Card' : 'EFT'}</td>
                  <td>
                    {d.donation_kind === 'cash'
                      ? formatZAR(d.amount)
                      : `${d.items}${d.quantity ? ` (${formatNumber(d.quantity)} ${d.unit || ''})` : ''}`}
                  </td>
                  <td><span className={`tag ${d.status}`}>{STATUS_LABELS[d.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
