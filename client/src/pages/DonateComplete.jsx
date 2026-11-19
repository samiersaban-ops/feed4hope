import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, formatZAR } from '../api.js'

const POLL_MS = 2000
const POLL_LIMIT = 15 // about 30 seconds

// Donors land here after Yoco's payment page
export default function DonateComplete() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const result = params.get('result') // 'cancelled' | 'failed' | null (success)
  const [payment, setPayment] = useState(null)
  const [error, setError] = useState('')
  const [gaveUp, setGaveUp] = useState(false)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    let tries = 0
    let timer

    const check = async () => {
      try {
        if (result && tries === 0) await api(`/donations/payment/${token}/abandon`, { method: 'POST', body: { result } })
        const { payment: p } = await api(`/donations/payment/${token}`)
        if (cancelled) return
        setPayment(p)
        tries += 1
        // Payment confirmation arrives from Yoco separately, so keep checking for a little while
        if (!result && p.payment_status === 'pending') {
          if (tries < POLL_LIMIT) timer = setTimeout(check, POLL_MS)
          else setGaveUp(true)
        }
      } catch (e) {
        if (!cancelled) setError(e.message)
      }
    }
    check()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [token, result])

  if (!token) return <Shell title="Payment not found"><p>This link is incomplete.</p><Actions /></Shell>
  if (error) return <Shell title="Something went wrong"><p>{error}</p><Actions /></Shell>
  if (!payment) return <Shell title="Checking your payment…"><p className="muted">One moment please.</p></Shell>

  const { reference, amount, payment_status: status } = payment

  if (status === 'paid') {
    return (
      <Shell title="Thank you!">
        <p>Your card donation of <strong>{formatZAR(amount)}</strong> was successful.</p>
        <p className="ref">{reference}</p>
        <p className="muted">Keep this reference for your records.{payment.wants_tax_certificate ? ' We\'ll send your Section 18A certificate by email.' : ''}</p>
        <Actions />
      </Shell>
    )
  }

  if (status === 'cancelled' || status === 'failed') {
    return (
      <Shell title={status === 'failed' ? 'Payment didn\'t go through' : 'Payment cancelled'}>
        <p>No money was taken for donation <strong>{reference}</strong>. You can try again, or choose EFT instead.</p>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <Link to="/donate" className="btn orange">Try again</Link>
          <Link to="/" className="btn secondary">Back to home</Link>
        </div>
      </Shell>
    )
  }

  // Still pending
  return (
    <Shell title={gaveUp ? 'Thank you, we\'re confirming your payment' : 'Confirming your payment…'}>
      <p>Donation <strong>{reference}</strong> for <strong>{formatZAR(amount)}</strong>.</p>
      {gaveUp
        ? <p className="muted">Confirmation from the bank is taking a little longer than usual. You don't need to pay again; we'll update your donation as soon as it comes through.</p>
        : <p className="muted">This usually takes a few seconds.</p>}
      {gaveUp && <Actions />}
    </Shell>
  )
}

function Shell({ title, children }) {
  return (
    <section className="page narrow">
      <div className="card confirm">
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  )
}

function Actions() {
  return (
    <div className="actions" style={{ justifyContent: 'center' }}>
      <Link to="/donate" className="btn secondary">Make another donation</Link>
      <Link to="/" className="btn">Back to home</Link>
    </div>
  )
}
