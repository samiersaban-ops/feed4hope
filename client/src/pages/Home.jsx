import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatNumber } from '../api.js'
import { useAuth } from '../auth.jsx'
import { LogoMark } from '../components/Logo.jsx'

export default function Home() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    api('/stats').then(setStats).catch(() => {})
  }, [])

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Ubuntu · I am because we are</span>
          <h1>Together we <em>feed hope</em></h1>
          <p>
            Individuals, groups and companies working together against hunger. Share where, what and how much you are
            feeding or giving, or donate cash or goods to support the work.
          </p>
          <div className="actions">
            {user
              ? <Link to="/activities/new" className="btn gold">Record feeding or giving</Link>
              : <Link to="/register" className="btn gold">Register to take part</Link>}
            <Link to="/donate" className="btn orange">Donate cash or goods</Link>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="disc"><LogoMark size={180} title="" /></div>
        </div>
      </section>
      <div className="stripe" />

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
          <span className="num">1</span>
          <h3>Register</h3>
          <p>Sign up as an individual, a group (community organisation, mosque, church, NGO) or a company.</p>
          <Link to={user ? '/dashboard' : '/register'}>{user ? 'Go to your dashboard' : 'Create an account'} →</Link>
        </div>
        <div className="card feature">
          <span className="num">2</span>
          <h3>Record what you do</h3>
          <p>Tell us where you're feeding or giving, what you're providing, how much, and how often.</p>
          <Link to={user ? '/activities/new' : '/register'}>Record an activity →</Link>
        </div>
        <div className="card feature">
          <span className="num">3</span>
          <h3>Donate</h3>
          <p>Individuals and companies can pledge cash or donate goods (food, blankets, supplies) for drop-off or collection.</p>
          <Link to="/donate">Make a donation →</Link>
        </div>
      </section>

      <section className="band">
        <div>
          <h2>See where feeding is happening</h2>
          <p>Soup kitchens, food parcels and giving across the country, shared by our members.</p>
        </div>
        <Link to="/map" className="btn gold">Open the feeding map</Link>
      </section>
    </>
  )
}
