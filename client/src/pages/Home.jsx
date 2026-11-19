import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatNumber } from '../api.js'
import { useAuth } from '../auth.jsx'

export default function Home() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    api('/stats').then(setStats).catch(() => {})
  }, [])

  return (
    <>
      <section className="hero">
        <h1>Together we feed hope</h1>
        <p>
          Individuals, groups and companies working together against hunger. Register to share where, what and how much
          you are feeding or giving, or donate cash or goods to support the work.
        </p>
        <div className="actions">
          {user
            ? <Link to="/activities/new" className="btn">Record feeding or giving</Link>
            : <Link to="/register" className="btn">Register to take part</Link>}
          <Link to="/donate" className="btn orange">Donate cash or goods</Link>
        </div>
      </section>

      {stats && (
        <section className="stats" aria-label="Impact so far">
          <div className="stat"><strong>{formatNumber(stats.meals)}</strong><span>meals recorded</span></div>
          <div className="stat"><strong>{formatNumber(stats.people_reached)}</strong><span>people reached</span></div>
          <div className="stat"><strong>{formatNumber(stats.activities)}</strong><span>feeding &amp; giving activities</span></div>
          <div className="stat"><strong>{formatNumber(stats.members)}</strong><span>registered members</span></div>
          <div className="stat"><strong>{formatNumber(stats.donations)}</strong><span>donations</span></div>
        </section>
      )}

      <section className="grid">
        <div className="card feature">
          <h3>1. Register</h3>
          <p>Sign up as an individual, a group (community organisation, mosque, NGO) or a company.</p>
          <Link to={user ? '/dashboard' : '/register'}>{user ? 'Go to your dashboard' : 'Create an account'} →</Link>
        </div>
        <div className="card feature">
          <h3>2. Record what you do</h3>
          <p>Tell us where you're feeding or giving, what you're providing, how much, and how often.</p>
          <Link to={user ? '/activities/new' : '/register'}>Record an activity →</Link>
        </div>
        <div className="card feature">
          <h3>3. Donate</h3>
          <p>Individuals and companies can pledge cash or donate goods (food, blankets, supplies) for drop-off or collection.</p>
          <Link to="/donate">Make a donation →</Link>
        </div>
      </section>

      <div className="actions" style={{ justifyContent: 'center', marginTop: '2rem' }}>
        <Link to="/map" className="btn secondary">See where feeding is happening</Link>
      </div>
    </>
  )
}
