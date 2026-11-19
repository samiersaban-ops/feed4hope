import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'

export const SA_CENTER = [-29.0, 24.5]
export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) })
  return null
}

function FlyTo({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    if (lat != null && lng != null) map.flyTo([lat, lng], Math.max(map.getZoom(), 14))
  }, [lat, lng, map])
  return null
}

// Click the map to set a location; "Use my location" uses the browser's GPS
export default function MapPicker({ lat, lng, onChange }) {
  const has = lat != null && lng != null && lat !== '' && lng !== ''
  const pick = (la, ln) => onChange(Number(la.toFixed(6)), Number(ln.toFixed(6)))

  const useMyLocation = () => {
    if (!navigator.geolocation) return alert('Your browser cannot share its location.')
    navigator.geolocation.getCurrentPosition(
      (pos) => pick(pos.coords.latitude, pos.coords.longitude),
      () => alert('Could not get your location. Click the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div>
      <div className="map small">
        <MapContainer center={has ? [lat, lng] : SA_CENTER} zoom={has ? 14 : 5} scrollWheelZoom style={{ height: '100%' }}>
          <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
          <ClickToPick onPick={pick} />
          {has && <FlyTo lat={lat} lng={lng} />}
          {has && <CircleMarker center={[lat, lng]} radius={10} pathOptions={{ color: '#c2410c', fillOpacity: 0.85 }} />}
        </MapContainer>
      </div>
      <div className="actions" style={{ marginTop: '0.3rem' }}>
        <button type="button" className="btn secondary small" onClick={useMyLocation}>Use my location</button>
        {has && <button type="button" className="btn secondary small" onClick={() => onChange(null, null)}>Clear pin</button>}
        <span className="hint muted" style={{ alignSelf: 'center', fontSize: '0.85rem' }}>
          {has ? `Pinned at ${lat}, ${lng}` : 'Click the map to drop a pin (optional)'}
        </span>
      </div>
    </div>
  )
}
