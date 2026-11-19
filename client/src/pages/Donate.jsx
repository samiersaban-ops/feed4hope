import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatZAR } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useForm, Field, Choices, FormError } from '../components/Form.jsx'

const QUICK_AMOUNTS = [100, 250, 500, 1000, 5000]

export default function Donate() {
  const { user } = useAuth()
  const [result, setResult] = useState(null)
  const [cardEnabled, setCardEnabled] = useState(false)
  const [redirecting, setRedirecting] = useState(false)

  useEffect(() => {
    api('/config')
      .then((c) => {
        setCardEnabled(c.cardPayments)
        if (c.cardPayments) setValues((v) => ({ ...v, payment_method: 'card' }))
      })
      .catch(() => {})
  }, [])

  const isCompanyUser = user?.account_type === 'company'
  const { values, setValues, set, errors, formError, busy, onChange, submit } = useForm({
    donor_type: isCompanyUser ? 'company' : 'individual',
    donor_name: user && user.account_type !== 'group' ? user.name : '',
    contact_person: user?.contact_person || '',
    email: user?.email || '',
    phone: user?.phone || '',
    donation_kind: 'cash',
    payment_method: 'eft',
    amount: '',
    items: '', quantity: '', unit: '', estimated_value: '',
    delivery_method: '', collection_address: '',
    wants_tax_certificate: false, tax_number: '',
    notes: '',
  })

  // Pre-fill empty fields once the signed-in user has loaded
  useEffect(() => {
    if (!user) return
    setValues((v) => ({
      ...v,
      donor_type: user.account_type === 'company' ? 'company' : v.donor_type,
      donor_name: v.donor_name || (user.account_type !== 'group' ? user.name : ''),
      contact_person: v.contact_person || user.contact_person || '',
      email: v.email || user.email || '',
      phone: v.phone || user.phone || '',
    }))
  }, [user, setValues])

  const onSubmit = submit(async (v) => {
    const data = await api('/donations', { method: 'POST', body: v })
    if (data.redirectUrl) {
      // Card: continue on Yoco's secure payment page
      setRedirecting(true)
      window.location.assign(data.redirectUrl)
      return
    }
    setResult(data)
    window.scrollTo({ top: 0 })
  })

  if (result) return <Confirmation {...result} onAnother={() => setResult(null)} />

  const company = values.donor_type === 'company'
  const cash = values.donation_kind === 'cash'
  const payByCard = cash && cardEnabled && values.payment_method === 'card'

  if (redirecting) {
    return (
      <section className="page narrow center">
        <div className="card">
          <h2>Taking you to secure card payment…</h2>
          <p className="muted">You'll pay on Yoco's secure page, then come back here.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="page narrow">
      <h1>Donate</h1>
      <p className="muted">
        {cardEnabled ? 'Give by card or EFT, or donate goods.' : 'Pledge cash by EFT or donate goods.'} You don't need an account to donate.
      </p>
      <FormError message={formError} />
      <form className="card" onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend>I am donating as</legend>
          <Choices
            name="donor_type" value={values.donor_type} onChange={onChange} error={errors.donor_type}
            options={[
              { value: 'individual', label: 'An individual' },
              { value: 'company', label: 'A company' },
            ]}
          />
        </fieldset>

        <fieldset>
          <legend>What would you like to give?</legend>
          <Choices
            name="donation_kind" value={values.donation_kind} onChange={onChange} error={errors.donation_kind}
            options={[
              { value: 'cash', label: 'Money', hint: cardEnabled ? 'Pay by card or EFT' : 'Pledge an amount and pay by EFT' },
              { value: 'in_kind', label: 'In kind', hint: 'Food, blankets, clothing, supplies' },
            ]}
          />
        </fieldset>

        {cash ? (
          <fieldset>
            <legend>Amount</legend>
            <div className="actions" style={{ marginTop: 0, marginBottom: '0.75rem' }}>
              {QUICK_AMOUNTS.map((a) => (
                <button type="button" key={a} className={`btn small ${Number(values.amount) === a ? '' : 'secondary'}`}
                  onClick={() => set('amount', String(a))}>
                  {formatZAR(a).replace(/[.,]00$/, '')}
                </button>
              ))}
            </div>
            <div className="fields">
              <Field label="Amount (R)" error={errors.amount}>
                <input type="number" min="1" step="0.01" inputMode="decimal" name="amount" value={values.amount} onChange={onChange} required />
              </Field>
            </div>
            {cardEnabled && (
              <div style={{ marginTop: '1.1rem' }}>
                <span className="label" style={{ fontWeight: 600, display: 'block', marginBottom: '0.4rem' }}>How would you like to pay?</span>
                <Choices
                  name="payment_method" value={values.payment_method} onChange={onChange} error={errors.payment_method}
                  options={[
                    { value: 'card', label: 'Card', hint: 'Pay now, securely with Yoco' },
                    { value: 'eft', label: 'EFT', hint: 'Get our bank details and a reference' },
                  ]}
                />
              </div>
            )}
          </fieldset>
        ) : (
          <fieldset>
            <legend>Goods</legend>
            <div className="fields">
              <Field label="What are you donating?" error={errors.items} full hint="e.g. 20 x 10kg bags of rice, 50 blankets, tinned food">
                <textarea name="items" value={values.items} onChange={onChange} required />
              </Field>
              <Field label="Quantity (optional)" error={errors.quantity}>
                <input type="number" min="0" step="any" name="quantity" value={values.quantity} onChange={onChange} />
              </Field>
              <Field label="Unit (optional)" error={errors.unit}>
                <input name="unit" value={values.unit} onChange={onChange} list="unit-options" placeholder="kg, items, boxes…" />
                <datalist id="unit-options">
                  {['kg', 'items', 'boxes', 'bags', 'litres', 'parcels', 'blankets'].map((u) => <option key={u} value={u} />)}
                </datalist>
              </Field>
              <Field label="Estimated value in R (optional)" error={errors.estimated_value}>
                <input type="number" min="0" step="0.01" name="estimated_value" value={values.estimated_value} onChange={onChange} />
              </Field>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <span className="label" style={{ fontWeight: 600, display: 'block', marginBottom: '0.4rem' }}>How will we get it?</span>
              <Choices
                name="delivery_method" value={values.delivery_method} onChange={onChange} error={errors.delivery_method}
                options={[
                  { value: 'drop_off', label: "I'll drop it off" },
                  { value: 'collection', label: 'Please collect it' },
                ]}
              />
            </div>
            {values.delivery_method === 'collection' && (
              <div className="fields" style={{ marginTop: '0.9rem' }}>
                <Field label="Collection address" error={errors.collection_address} full>
                  <textarea name="collection_address" value={values.collection_address} onChange={onChange} required />
                </Field>
              </div>
            )}
          </fieldset>
        )}

        <fieldset>
          <legend>Your details</legend>
          <div className="fields">
            <Field label={company ? 'Company name' : 'Full name'} error={errors.donor_name}>
              <input name="donor_name" value={values.donor_name} onChange={onChange} autoComplete={company ? 'organization' : 'name'} required />
            </Field>
            {company && (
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
          </div>
          <label className="check" style={{ marginTop: '0.9rem' }}>
            <input type="checkbox" name="wants_tax_certificate" checked={values.wants_tax_certificate} onChange={onChange} />
            <span>I'd like a Section 18A tax certificate</span>
          </label>
          {values.wants_tax_certificate && (
            <div className="fields" style={{ marginTop: '0.6rem' }}>
              <Field label={company ? 'Company tax / registration number (optional)' : 'ID or tax number (optional)'} error={errors.tax_number}>
                <input name="tax_number" value={values.tax_number} onChange={onChange} />
              </Field>
            </div>
          )}
        </fieldset>

        <fieldset>
          <div className="fields">
            <Field label="Message or notes (optional)" error={errors.notes} full>
              <textarea name="notes" value={values.notes} onChange={onChange} />
            </Field>
          </div>
        </fieldset>

        <div className="actions">
          <button className="btn orange" disabled={busy}>
            {busy
              ? 'Submitting…'
              : payByCard
                ? `Pay ${values.amount ? formatZAR(values.amount) : ''} by card`
                : cash ? `Pledge ${values.amount ? formatZAR(values.amount) : 'donation'}` : 'Submit donation'}
          </button>
          {payByCard && <span className="muted" style={{ alignSelf: 'center', fontSize: '0.88rem' }}>🔒 You'll pay on Yoco's secure page</span>}
        </div>
      </form>
    </section>
  )
}

function Confirmation({ donation, instructions, onAnother }) {
  return (
    <section className="page narrow">
      <div className="card confirm">
        <h1>Thank you!</h1>
        <p>Your {donation.donation_kind === 'cash' ? 'pledge' : 'donation'} has been recorded. Your reference number is:</p>
        <p className="ref">{donation.reference}</p>

        {instructions.type === 'eft' && (
          <>
            <p>Please pay <strong>{formatZAR(donation.amount)}</strong> by EFT using these details, with <strong>{donation.reference}</strong> as the payment reference:</p>
            <dl className="details">
              <dt>Account name</dt><dd>{instructions.bank.account_name}</dd>
              <dt>Bank</dt><dd>{instructions.bank.bank}</dd>
              <dt>Account number</dt><dd>{instructions.bank.account_number}</dd>
              <dt>Branch code</dt><dd>{instructions.bank.branch_code}</dd>
              <dt>Reference</dt><dd>{donation.reference}</dd>
            </dl>
          </>
        )}
        {instructions.type === 'drop_off' && (
          <p>Please drop your goods off at <strong>{instructions.address}</strong> and quote <strong>{donation.reference}</strong>.</p>
        )}
        {instructions.type === 'collection' && (
          <p>We'll contact you at <strong>{donation.email}</strong> to arrange collection.</p>
        )}
        {donation.wants_tax_certificate && <p className="muted">We'll send your Section 18A certificate once your donation is received.</p>}

        <div className="actions" style={{ justifyContent: 'center' }}>
          <button className="btn secondary" onClick={onAnother}>Make another donation</button>
          <Link to="/" className="btn">Back to home</Link>
        </div>
      </div>
    </section>
  )
}
