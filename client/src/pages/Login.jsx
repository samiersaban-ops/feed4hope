import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useForm, Field, FormError } from '../components/Form.jsx'

export default function Login() {
  const { setUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { values, errors, formError, busy, onChange, submit } = useForm({ email: '', password: '' })

  const onSubmit = submit(async (v) => {
    const { user } = await api('/auth/login', { method: 'POST', body: v })
    setUser(user)
    navigate(location.state?.from || (user.role === 'admin' ? '/admin' : '/dashboard'), { replace: true })
  })

  return (
    <section className="page narrow">
      <h1>Log in</h1>
      <FormError message={formError} />
      <form className="card" onSubmit={onSubmit} noValidate>
        <div className="fields">
          <Field label="Email" error={errors.email} full>
            <input type="email" name="email" value={values.email} onChange={onChange} autoComplete="email" required />
          </Field>
          <Field label="Password" error={errors.password} full>
            <input type="password" name="password" value={values.password} onChange={onChange} autoComplete="current-password" required />
          </Field>
        </div>
        <div className="actions">
          <button className="btn" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        </div>
        <p className="muted" style={{ marginTop: '1rem' }}>New here? <Link to="/register">Create an account</Link></p>
      </form>
    </section>
  )
}
