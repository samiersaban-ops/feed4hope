import crypto from 'node:crypto'

// Yoco Checkout API: https://developer.yoco.com/docs/checkout-api
const API = 'https://payments.yoco.com/api'
const SIGNATURE_TOLERANCE_SECONDS = 3 * 60

export const cardPaymentsEnabled = () => Boolean(process.env.YOCO_SECRET_KEY)

export function appUrl() {
  return (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '')
}

// Creates a hosted checkout and returns { id, redirectUrl, ... }
export async function createCheckout({ amountCents, reference, donationId, token }) {
  const back = `${appUrl()}/donate/complete?token=${token}`
  const res = await fetch(`${API}/checkouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.YOCO_SECRET_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `donation-${reference}`,
    },
    body: JSON.stringify({
      amount: amountCents,
      currency: 'ZAR',
      successUrl: back,
      cancelUrl: `${back}&result=cancelled`,
      failureUrl: `${back}&result=failed`,
      externalId: reference,
      metadata: { donationId: String(donationId), reference },
      lineItems: [
        { displayName: `Donation to Feed4Hope (${reference})`, quantity: 1, pricingDetails: { price: amountCents } },
      ],
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.redirectUrl) {
    const err = new Error(`Yoco checkout failed (${res.status}): ${data.message || data.description || 'unknown error'}`)
    err.yoco = data
    throw err
  }
  return data
}

// Verifies a webhook using Yoco's signing scheme (Standard Webhooks):
// HMAC-SHA256 of "<webhook-id>.<webhook-timestamp>.<raw body>" with the base64 secret after "whsec_"
export function verifyWebhook(headers, rawBody) {
  const secret = process.env.YOCO_WEBHOOK_SECRET
  if (!secret) return { ok: false, reason: 'YOCO_WEBHOOK_SECRET is not set' }

  const id = headers['webhook-id']
  const timestamp = headers['webhook-timestamp']
  const signatureHeader = headers['webhook-signature']
  if (!id || !timestamp || !signatureHeader) return { ok: false, reason: 'missing signature headers' }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp))
  if (!Number.isFinite(age) || age > SIGNATURE_TOLERANCE_SECONDS) return { ok: false, reason: 'timestamp outside tolerance' }

  const key = Buffer.from(secret.split('_')[1] || '', 'base64')
  const expected = crypto.createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest()

  // Header can hold several space-separated "v1,<base64>" signatures
  const match = signatureHeader.split(' ').some((entry) => {
    const [, sig] = entry.split(',')
    if (!sig) return false
    const given = Buffer.from(sig, 'base64')
    return given.length === expected.length && crypto.timingSafeEqual(given, expected)
  })
  return match ? { ok: true } : { ok: false, reason: 'signature mismatch' }
}
