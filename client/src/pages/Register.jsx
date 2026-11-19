import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useForm, Field, Choices, FormError } from '../components/Form.jsx'

export default function Register() {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const { values, errors, formError, busy, onChange, submit } = useForm({
    account_type: 'individual', name: '', contact_person: '', email: '', phone: '', city: '', password: '',
  })
  const isOrg = values.account_type !== 'individual'

  const onSubmit = submit(async (v) => {
    const { user } = await api('/auth/register', { method: 'POST', body: v })
    setUser(user)
    navigate('/dashboard', { state: { welcome: true } })
  })

  return (
    <section className="page narrow">
      <h1>Register</h1>
      <p className="muted">Create an account to record where, what and how much you are feeding or giving.</p>
      <FormError message={formError} />
      <form className="card" onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend>I am registering as</legend>
          <Choices
            name="account_type" value={values.account_type} onChange={onChange} error={errors.account_type}
            options={[
              { value: 'individual', label: 'An individual', hint: 'Just me' },
              { value: 'group', label: 'A group', hint: 'Community, NGO, mosque, church…' },
              { value: 'company', label: 'A company', hint: 'Business or corporate' },
            ]}
          />
        </fieldset>
        <div className="fields">
          <Field label={isOrg ? (values.account_type === 'group' ? 'Group name' : 'Company name') : 'Full name'} error={errors.name}>
            <input name="name" value={values.name} onChange={onChange} autoComplete={isOrg ? 'organization' : 'name'} required />
          </Field>
          {isOrg && (
            <Field label="Contact person" error={errors.contact_person}>
              <input name="contact_person" value={values.contact_person} onChange={onChange} autoComplete="name" required />
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            <input type="email" name="email" value={values.email} onChange={onChange} autoComplete="email" required />
          </Field>
          <Field label="Phone (optional)" error={errors.phone}>
            <input type="tel" name="phone" value={values.phone} onChange={onChange} autoComplete="tel" />
          </Field>
          <Field label="City / town (optional)" error={errors.city}>
            <input name="city" value={values.city} onChange={onChange} autoComplete="address-level2" />
          </Field>
          <Field label="Password" error={errors.password} hint="At least 8 characters">
            <input type="password" name="password" value={values.password} onChange={onChange} autoComplete="new-password" required />
          </Field>
        </div>
        <div className="actions">
          <button className="btn" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        </div>
        <p className="muted" style={{ marginTop: '1rem' }}>Already registered? <Link to="/login">Log in</Link></p>
      </form>
    </section>
  )
}
