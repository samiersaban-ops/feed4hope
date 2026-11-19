import crypto from 'node:crypto'
import express, { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { query } from '../db.js'
import { requireAuth } from '../auth.js'
import { donationSchema, validate } from '../validation.js'
import { wrap } from '../util.js'
import { cardPaymentsEnabled, createCheckout, verifyWebhook } from '../yoco.js'

const router = Router()

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many donations from this connection. Please try again later.' } })

function instructionsFor(donation) {
  if (donation.donation_kind === 'cash') {
    return {
      type: 'eft',
      bank: {
        account_name: process.env.BANK_ACCOUNT_NAME,
        bank: process.env.BANK_NAME,
        account_number: process.env.BANK_ACCOUNT_NUMBER,
        branch_code: process.env.BANK_BRANCH_CODE,
      },
    }
  }
  if (donation.delivery_method === 'drop_off') {
    return { type: 'drop_off', address: process.env.DROP_OFF_ADDRESS }
  }
  return { type: 'collection' }
}

// Anyone can donate; signed-in donations are linked to the account
router.post('/', limiter, wrap(async (req, res) => {
  const d = validate(donationSchema, req.body, res)
  if (!d) return

  const cash = d.donation_kind === 'cash'
  const card = cash && d.payment_method === 'card'
  if (card && !cardPaymentsEnabled()) {
    return res.status(400).json({ error: 'Card payments are not available yet. Please choose EFT.' })
  }

  const values = [
    req.user?.id ?? null, d.donor_type, d.donor_name,
    d.donor_type === 'company' ? d.contact_person : null,
    d.email, d.phone, d.donation_kind,
    cash ? d.amount : null,
    cash ? null : d.items,
    cash ? null : d.quantity,
    cash ? null : d.unit,
    cash ? null : d.estimated_value,
    cash ? null : d.delivery_method,
    !cash && d.delivery_method === 'collection' ? d.collection_address : null,
    d.wants_tax_certificate,
    d.wants_tax_certificate ? d.tax_number : null,
    d.notes,
    card ? 'card' : 'eft',
    card ? 'pending' : null,
    crypto.randomBytes(18).toString('base64url'),
  ]

  const { rows } = await query(
    `WITH n AS (SELECT nextval(pg_get_serial_sequence('donations', 'id')) AS id)
     INSERT INTO donations (id, reference, user_id, donor_type, donor_name, contact_person, email, phone,
                            donation_kind, amount, items, quantity, unit, estimated_value, delivery_method,
                            collection_address, wants_tax_certificate, tax_number, notes,
                            payment_method, payment_status, public_token)
     SELECT n.id, 'F4H-' || lpad(n.id::text, 6, '0'), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
       FROM n
     RETURNING *`,
    values,
  )
  const donation = rows[0]

  if (!card) {
    return res.status(201).json({ donation, instructions: instructionsFor(donation) })
  }

  // Card: create a Yoco checkout and send the donor there to pay
  try {
    const checkout = await createCheckout({
      amountCents: Math.round(donation.amount * 100),
      reference: donation.reference,
      donationId: donation.id,
      token: donation.public_token,
    })
    await query('UPDATE donations SET yoco_checkout_id = $1 WHERE id = $2', [checkout.id, donation.id])
    res.status(201).json({ donation: { reference: donation.reference }, redirectUrl: checkout.redirectUrl })
  } catch (err) {
    console.error(err.message, err.yoco ?? '')
    await query(`UPDATE donations SET payment_status = 'failed', status = 'cancelled' WHERE id = $1`, [donation.id])
    res.status(502).json({ error: 'We could not start the card payment. Please try again or choose EFT.' })
  }
}))

// Lets the donor check a card payment after returning from Yoco (by secret token, not guessable reference)
router.get('/payment/:token', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT reference, amount, payment_status, status, email, wants_tax_certificate
       FROM donations WHERE public_token = $1 AND payment_method = 'card'`,
    [req.params.token],
  )
  if (!rows.length) return res.status(404).json({ error: 'Payment not found.' })
  res.json({ payment: rows[0] })
}))

// Donor cancelled on Yoco's page, or the payment failed there
router.post('/payment/:token/abandon', wrap(async (req, res) => {
  const result = req.body?.result === 'failed' ? 'failed' : 'cancelled'
  await query(
    `UPDATE donations SET payment_status = $1, status = 'cancelled'
      WHERE public_token = $2 AND payment_method = 'card' AND payment_status = 'pending'`,
    [result, req.params.token],
  )
  res.json({ ok: true })
}))

router.get('/mine', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM donations WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id])
  res.json({ donations: rows })
}))

export default router

// Yoco webhook: needs the raw body to check the signature, so it's mounted before express.json()
export const yocoWebhook = [
  express.raw({ type: '*/*', limit: '100kb' }),
  wrap(async (req, res) => {
    const raw = req.body instanceof Buffer ? req.body.toString('utf8') : ''
    const check = verifyWebhook(req.headers, raw)
    if (!check.ok) {
      console.warn('Rejected Yoco webhook:', check.reason)
      return res.status(403).json({ error: 'Invalid signature.' })
    }

    let event
    try {
      event = JSON.parse(raw)
    } catch {
      return res.status(400).json({ error: 'Invalid JSON.' })
    }

    const payment = event.payload || {}
    const meta = payment.metadata || {}
    const { rows } = await query(
      `SELECT id, amount, payment_status FROM donations
        WHERE payment_method = 'card' AND (yoco_checkout_id = $1 OR id::text = $2)
        LIMIT 1`,
      [meta.checkoutId ?? null, meta.donationId ?? null],
    )
    const donation = rows[0]
    if (!donation) {
      console.warn('Yoco webhook for unknown donation', event.id, meta)
      return res.json({ ok: true }) // acknowledge so Yoco doesn't keep retrying
    }

    if (event.type === 'payment.succeeded') {
      if (Math.round(donation.amount * 100) !== payment.amount) {
        console.error(`Yoco amount mismatch for donation ${donation.id}: expected ${donation.amount * 100}, got ${payment.amount}`)
        return res.json({ ok: true })
      }
      await query(
        `UPDATE donations SET payment_status = 'paid', status = 'received', yoco_payment_id = $1, paid_at = now()
          WHERE id = $2 AND payment_status IS DISTINCT FROM 'paid'`,
        [payment.id ?? null, donation.id],
      )
      console.log(`Donation ${donation.id} paid by card (${payment.mode ?? 'unknown'} mode)`)
    } else if (event.type === 'payment.failed') {
      await query(
        `UPDATE donations SET payment_status = 'failed' WHERE id = $1 AND payment_status = 'pending'`,
        [donation.id],
      )
    }
    res.json({ ok: true })
  }),
]
