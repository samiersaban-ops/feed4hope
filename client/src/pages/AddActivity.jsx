import { useNavigate, Link } from 'react-router-dom'
import { api, UNITS, FREQUENCIES, PROVINCES } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useForm, Field, Choices, FormError } from '../components/Form.jsx'
import MapPicker from '../components/MapPicker.jsx'

const today = () => new Date().toISOString().slice(0, 10)

export default function AddActivity() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { values, set, errors, formError, busy, onChange, submit } = useForm({
    activity_type: 'feeding', what: '', quantity: '', unit: 'meals', people_reached: '', frequency: 'once',
    activity_date: today(), location_name: '', address: '', suburb: '', city: user?.city || '', province: '',
    lat: null, lng: null, is_public: true, notes: '',
  })

  const onSubmit = submit(async (v) => {
    await api('/activities', { method: 'POST', body: v })
    navigate('/dashboard', { state: { saved: true } })
  })

  const feeding = values.activity_type === 'feeding'

  return (
    <section className="page narrow">
      <p><Link to="/dashboard">← My dashboard</Link></p>
      <h1>Record feeding or giving</h1>
      <p className="muted">Tell us where, what and how much. Repeat activities (e.g. a weekly soup kitchen) can be recorded once with how often they happen.</p>
      <FormError message={formError} />
      <form className="card" onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend>What are you doing?</legend>
          <Choices
            name="activity_type" value={values.activity_type} onChange={onChange} error={errors.activity_type}
            options={[
              { value: 'feeding', label: 'Feeding', hint: 'Cooked meals, soup kitchens, sandwiches' },
              { value: 'giving', label: 'Giving', hint: 'Food parcels, hampers, groceries, other goods' },
            ]}
          />
        </fieldset>

        <fieldset>
          <legend>What and how much</legend>
          <div className="fields">
            <Field label={feeding ? 'What are you serving?' : 'What are you giving?'} error={errors.what} full
              hint={feeding ? 'e.g. Breyani and juice, soup and bread' : 'e.g. Monthly grocery hampers, winter blankets'}>
              <input name="what" value={values.what} onChange={onChange} required />
            </Field>
            <Field label="Quantity" error={errors.quantity}>
              <input type="number" min="0" step="any" inputMode="decimal" name="quantity" value={values.quantity} onChange={onChange} required />
            </Field>
            <Field label="Unit" error={errors.unit}>
              <select name="unit" value={values.unit} onChange={onChange}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </Field>
            <Field label="People reached (optional)" error={errors.people_reached} hint="Roughly how many people benefit">
              <input type="number" min="0" step="1" inputMode="numeric" name="people_reached" value={values.people_reached} onChange={onChange} />
            </Field>
            <Field label="How often" error={errors.frequency}>
              <select name="frequency" value={values.frequency} onChange={onChange}>
                {Object.entries(FREQUENCIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            <Field label={values.frequency === 'once' ? 'Date' : 'Starting from'} error={errors.activity_date}>
              <input type="date" name="activity_date" value={values.activity_date} onChange={onChange} required />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend>Where</legend>
          <div className="fields">
            <Field label="Place name" error={errors.location_name} full hint="e.g. Athlone Community Hall, Masjid ul-Quds, Bonteheuwel taxi rank">
              <input name="location_name" value={values.location_name} onChange={onChange} required />
            </Field>
            <Field label="Street address (optional)" error={errors.address} full hint="Only admins see this. The public map shows the place name, suburb and city.">
              <input name="address" value={values.address} onChange={onChange} autoComplete="street-address" />
            </Field>
            <Field label="Suburb (optional)" error={errors.suburb}>
              <input name="suburb" value={values.suburb} onChange={onChange} />
            </Field>
            <Field label="City / town" error={errors.city}>
              <input name="city" value={values.city} onChange={onChange} autoComplete="address-level2" required />
            </Field>
            <Field label="Province (optional)" error={errors.province}>
              <select name="province" value={values.province} onChange={onChange}>
                <option value="">Choose…</option>
                {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <div className="field full">
              <span className="label">Pin on the map (optional)</span>
              <MapPicker lat={values.lat} lng={values.lng} onChange={(la, ln) => { set('lat', la); set('lng', ln) }} />
              {(errors.lat || errors.lng) && <span className="error">Invalid map location</span>}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Anything else</legend>
          <div className="fields">
            <Field label="Notes (optional)" error={errors.notes} full>
              <textarea name="notes" value={values.notes} onChange={onChange} />
            </Field>
          </div>
          <label className="check" style={{ marginTop: '0.8rem' }}>
            <input type="checkbox" name="is_public" checked={values.is_public} onChange={onChange} />
            <span>Show this on the public feeding map (place name, suburb and city only; no contact details)</span>
          </label>
        </fieldset>

        <div className="actions">
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          <Link to="/dashboard" className="btn secondary">Cancel</Link>
        </div>
      </form>
    </section>
  )
}
