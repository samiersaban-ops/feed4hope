import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { query } from '../db.js'
import { requireAuth } from '../auth.js'
import { donationSchema, validate } from '../validation.js'
import { wrap } from '../util.js'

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
  ]

  const { rows } = await query(
    `WITH n AS (SELECT nextval(pg_get_serial_sequence('donations', 'id')) AS id)
     INSERT INTO donations (id, reference, user_id, donor_type, donor_name, contact_person, email, phone,
                            donation_kind, amount, items, quantity, unit, estimated_value, delivery_method,
                            collection_address, wants_tax_certificate, tax_number, notes)
     SELECT n.id, 'F4H-' || lpad(n.id::text, 6, '0'), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17
       FROM n
     RETURNING *`,
    values,
  )
  res.status(201).json({ donation: rows[0], instructions: instructionsFor(rows[0]) })
}))

router.get('/mine', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM donations WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id])
  res.json({ donations: rows })
}))

export default router
