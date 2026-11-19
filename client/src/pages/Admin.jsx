import { useEffect, useState } from 'react'
import { api, formatDate, formatNumber, formatZAR, ACCOUNT_TYPES, FREQUENCIES, STATUS_LABELS } from '../api.js'

const PAYMENT_LABELS = { pending: 'awaiting payment', paid: 'paid', failed: 'failed', cancelled: 'cancelled by donor' }

const TABS = [
  { key: 'donations', label: 'Donations' },
  { key: 'activities', label: 'Feeding & giving' },
  { key: 'users', label: 'Members' },
]

export default function Admin() {
  const [tab, setTab] = useState('donations')
  const [summary, setSummary] = useState(null)
  const [data, setData] = useState({})
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')

  const loadSummary = () => api('/admin/summary').then(setSummary).catch((e) => setError(e.message))

  useEffect(() => { loadSummary() }, [])

  useEffect(() => {
    setFilter('')
    api(`/admin/${tab}`)
      .then((d) => setData((prev) => ({ ...prev, [tab]: d[tab] })))
      .catch((e) => setError(e.message))
  }, [tab])

  const setStatus = async (id, status) => {
    try {
      const { donation } = await api(`/admin/donations/${id}`, { method: 'PATCH', body: { status } })
      setData((prev) => ({ ...prev, donations: prev.donations.map((d) => (d.id === id ? donation : d)) }))
      loadSummary()
    } catch (e) {
      setError(e.message)
    }
  }

  const removeActivity = async (id) => {
    if (!confirm('Delete this activity? This cannot be undone.')) return
    try {
      await api(`/activities/${id}`, { method: 'DELETE' })
      setData((prev) => ({ ...prev, activities: prev.activities.filter((a) => a.id !== id) }))
      loadSummary()
    } catch (e) {
      setError(e.message)
    }
  }

  const rows = data[tab]
  const q = filter.trim().toLowerCase()
  const filtered = rows && q ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q)) : rows

  return (
    <section>
      <h1>Admin</h1>
      {error && <div className="form-error">{error}</div>}

      {summary && (
        <div className="stats">
          <div className="stat"><strong>{formatNumber(summary.members)}</strong><span>members</span></div>
          <div className="stat"><strong>{formatNumber(summary.activities)}</strong><span>activities</span></div>
          <div className="stat"><strong>{formatNumber(summary.donations_pledged)}</strong><span>donations awaiting</span></div>
          <div className="stat"><strong>{formatZAR(summary.cash_pledged)}</strong><span>cash pledged, not yet received</span></div>
          <div className="stat"><strong>{formatZAR(summary.cash_received)}</strong><span>cash received</span></div>
        </div>
      )}

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="filters">
        <label className="field">
          <span className="label">Search</span>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Name, email, reference, city…" />
        </label>
        <a className="btn secondary" href={`/api/admin/export/${tab}`} download>Export CSV</a>
      </div>

      {!filtered ? (
        <p className="muted">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className="card center muted">Nothing here yet.</div>
      ) : (
        <div className="table-wrap">
          {tab === 'donations' && <DonationsTable rows={filtered} onStatus={setStatus} />}
          {tab === 'activities' && <ActivitiesTable rows={filtered} onDelete={removeActivity} />}
          {tab === 'users' && <UsersTable rows={filtered} />}
        </div>
      )}
    </section>
  )
}

function DonationsTable({ rows, onStatus }) {
  return (
    <table>
      <thead>
        <tr><th>Reference</th><th>Date</th><th>Donor</th><th>Contact</th><th>Donation</th><th>18A</th><th>Status</th></tr>
      </thead>
      <tbody>
        {rows.map((d) => (
          <tr key={d.id}>
            <td><strong>{d.reference}</strong></td>
            <td>{formatDate(d.created_at)}</td>
            <td>
              {d.donor_name}
              <div className="muted">{d.donor_type === 'company' ? `Company · ${d.contact_person}` : 'Individual'}</div>
            </td>
            <td>{d.email}{d.phone && <div className="muted">{d.phone}</div>}</td>
            <td>
              {d.donation_kind === 'cash' ? (
                <>
                  <strong>{formatZAR(d.amount)}</strong>
                  <div className="muted">
                    {d.payment_method === 'card' ? `Card · ${PAYMENT_LABELS[d.payment_status] || d.payment_status}` : 'EFT'}
                  </div>
                </>
              ) : (
                <>
                  {d.items}
                  {d.quantity != null && <div className="muted">{formatNumber(d.quantity)} {d.unit}</div>}
                  {d.estimated_value != null && <div className="muted">≈ {formatZAR(d.estimated_value)}</div>}
                  <div className="muted">{d.delivery_method === 'collection' ? `Collect: ${d.collection_address}` : 'Drop-off'}</div>
                </>
              )}
              {d.notes && <div className="muted">“{d.notes}”</div>}
            </td>
            <td>{d.wants_tax_certificate ? `Yes${d.tax_number ? ` (${d.tax_number})` : ''}` : 'No'}</td>
            <td>
              <select value={d.status} onChange={(e) => onStatus(d.id, e.target.value)} aria-label={`Status of ${d.reference}`}>
                {Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ActivitiesTable({ rows, onDelete }) {
  return (
    <table>
      <thead>
        <tr><th>Date</th><th>Type</th><th>What</th><th className="num">How much</th><th>Where</th><th>By</th><th>Public</th><th /></tr>
      </thead>
      <tbody>
        {rows.map((a) => (
          <tr key={a.id}>
            <td>{formatDate(a.activity_date)}<div className="muted">{FREQUENCIES[a.frequency]}</div></td>
            <td><span className={`tag ${a.activity_type}`}>{a.activity_type}</span></td>
            <td>{a.what}{a.notes && <div className="muted">{a.notes}</div>}</td>
            <td className="num">
              {formatNumber(a.quantity)} {a.unit}
              {a.people_reached != null && <div className="muted">{formatNumber(a.people_reached)} people</div>}
            </td>
            <td>
              {a.location_name}
              <div className="muted">{[a.address, a.suburb, a.city, a.province].filter(Boolean).join(', ')}</div>
            </td>
            <td>{a.by_name}<div className="muted">{a.by_email}</div></td>
            <td>{a.is_public ? 'Yes' : 'No'}</td>
            <td><button className="btn danger small" onClick={() => onDelete(a.id)}>Delete</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function UsersTable({ rows }) {
  return (
    <table>
      <thead>
        <tr><th>Name</th><th>Type</th><th>Email</th><th>Phone</th><th>City</th><th className="num">Activities</th><th className="num">Donations</th><th>Joined</th></tr>
      </thead>
      <tbody>
        {rows.map((u) => (
          <tr key={u.id}>
            <td>
              {u.name}{u.role === 'admin' && <> <span className="tag">admin</span></>}
              {u.contact_person && <div className="muted">{u.contact_person}</div>}
            </td>
            <td>{ACCOUNT_TYPES[u.account_type]}</td>
            <td>{u.email}</td>
            <td>{u.phone}</td>
            <td>{u.city}</td>
            <td className="num">{u.activity_count}</td>
            <td className="num">{u.donation_count}</td>
            <td>{formatDate(u.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
