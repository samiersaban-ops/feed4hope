import { useState } from 'react'

// Holds form values, field errors and submit state
export function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const onChange = (e) => {
    const { name, type, value, checked } = e.target
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }))
  }

  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }))

  const submit = (fn) => async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setFormError('')
    try {
      await fn(values)
    } catch (err) {
      setErrors(err.fields || {})
      setFormError(err.message)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setBusy(false)
    }
  }

  return { values, setValues, set, errors, formError, busy, onChange, submit }
}

export function Field({ label, error, hint, full, children }) {
  const message = Array.isArray(error) ? error[0] : error
  return (
    <label className={`field${full ? ' full' : ''}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
      {message && <span className="error">{message}</span>}
    </label>
  )
}

// Radio buttons shown as selectable cards
export function Choices({ name, value, onChange, options, error }) {
  const message = Array.isArray(error) ? error[0] : error
  return (
    <>
      <div className="choices" role="radiogroup">
        {options.map((o) => (
          <label key={o.value} className={`choice${value === o.value ? ' selected' : ''}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={onChange} />
            <strong>{o.label}</strong>
            {o.hint && <small>{o.hint}</small>}
          </label>
        ))}
      </div>
      {message && <span className="field error">{message}</span>}
    </>
  )
}

export function FormError({ message }) {
  return message ? <div className="form-error" role="alert">{message}</div> : null
}
