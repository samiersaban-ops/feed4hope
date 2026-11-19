import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { api, formatNumber, FREQUENCIES } from '../api.js'
import { SA_CENTER, TILE_URL, TILE_ATTRIBUTION } from '../components/MapPicker.jsx'
import ActivityCard from '../components/ActivityCard.jsx'

const COLORS = { feeding: '#c2410c', giving: '#0b6e4f' }

export default function FeedingMap() {
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [city, setCity] = useState('')
  const [type, setType] = useState('')

  useEffect(() => {
    const params = new URLSearchParams()
    if (city.trim()) params.set('city', city.trim())
    if (type) params.set('type', type)
    setLoading(true)
    // Wait briefly after typing before searching
    const t = setTimeout(() => {
      api(`/activities/public?${params}`)
        .then((d) => { setActivities(d.activities); setError('') })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(t)
  }, [city, type])

  const pinned = activities.filter((a) => a.lat != null && a.lng != null)

  return (
    <section>
      <h1>Where feeding is happening</h1>
      <p className="muted">Feeding schemes and giving shared by Feed4Hope members. Want to add yours? <Link to="/activities/new">Record an activity</Link>.</p>

      <div className="filters">
        <label className="field">
          <span className="label">City or suburb</span>
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Cape Town" />
        </label>
        <label className="field">
          <span className="label">Type</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Feeding and giving</option>
            <option value="feeding">Feeding only</option>
            <option value="giving">Giving only</option>
          </select>
        </label>
      </div>

      <div className="legend">
        <span><span className="dot feeding" />Feeding</span>
        <span><span className="dot giving" />Giving</span>
      </div>

      <div className="map">
        <MapContainer center={SA_CENTER} zoom={5} scrollWheelZoom style={{ height: '100%' }}>
          <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
          {pinned.map((a) => (
            <CircleMarker key={a.id} center={[a.lat, a.lng]} radius={9}
              pathOptions={{ color: COLORS[a.activity_type], fillColor: COLORS[a.activity_type], fillOpacity: 0.8 }}>
              <Popup>
                <strong>{a.location_name}</strong><br />
                {formatNumber(a.quantity)} {a.unit}: {a.what}<br />
                {FREQUENCIES[a.frequency]} · by {a.by_name}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      {error && <div className="form-error">{error}</div>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : activities.length === 0 ? (
        <div className="card center muted">No activities found{city || type ? ' for this search' : ' yet'}.</div>
      ) : (
        <>
          <p className="muted">{activities.length} {activities.length === 1 ? 'activity' : 'activities'}{pinned.length < activities.length ? ` (${pinned.length} on the map)` : ''}</p>
          <div className="grid">
            {activities.map((a) => <ActivityCard key={a.id} a={a} />)}
          </div>
        </>
      )}
    </section>
  )
}
