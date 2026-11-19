import { Router } from 'express'
import { query } from '../db.js'
import { requireAdmin } from '../auth.js'
import { donationStatusSchema, validate } from '../validation.js'
import { wrap, toCsv } from '../util.js'

const router = Router()
router.use(requireAdmin)

const QUERIES = {
  users: `SELECT u.id, u.account_type, u.name, u.contact_person, u.email, u.phone, u.city, u.role, u.created_at,
                 (SELECT count(*) FROM activities a WHERE a.user_id = u.id) AS activity_count,
                 (SELECT count(*) FROM donations d WHERE d.user_id = u.id) AS donation_count
            FROM users u ORDER BY u.created_at DESC`,
  activities: `SELECT a.*, u.name AS by_name, u.account_type, u.email AS by_email, u.phone AS by_phone
                 FROM activities a JOIN users u ON u.id = a.user_id
                ORDER BY a.activity_date DESC, a.id DESC`,
  donations: 'SELECT * FROM donations ORDER BY created_at DESC',
}

router.get('/summary', wrap(async (_req, res) => {
  const { rows } = await query(
    `SELECT
       (SELECT count(*) FROM users WHERE role = 'user') AS members,
       (SELECT count(*) FROM activities) AS activities,
       (SELECT count(*) FROM donations WHERE status = 'pledged') AS donations_pledged,
       (SELECT count(*) FROM donations WHERE status = 'received') AS donations_received,
       (SELECT coalesce(sum(amount), 0) FROM donations WHERE donation_kind = 'cash' AND status = 'pledged') AS cash_pledged,
       (SELECT coalesce(sum(amount), 0) FROM donations WHERE donation_kind = 'cash' AND status = 'received') AS cash_received`,
  )
  res.json(rows[0])
}))

for (const kind of Object.keys(QUERIES)) {
  router.get(`/${kind}`, wrap(async (_req, res) => {
    const { rows } = await query(QUERIES[kind])
    res.json({ [kind]: rows })
  }))
}

router.patch('/donations/:id', wrap(async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' })
  const d = validate(donationStatusSchema, req.body, res)
  if (!d) return

  const { rows } = await query('UPDATE donations SET status = $1 WHERE id = $2 RETURNING *', [d.status, id])
  if (!rows.length) return res.status(404).json({ error: 'Not found.' })
  res.json({ donation: rows[0] })
}))

router.get('/export/:kind', wrap(async (req, res) => {
  const sql = QUERIES[req.params.kind]
  if (!sql) return res.status(404).json({ error: 'Unknown export.' })
  const { rows } = await query(sql)
  const date = new Date().toISOString().slice(0, 10)
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="feed4hope-${req.params.kind}-${date}.csv"`)
  res.send('﻿' + toCsv(rows)) // BOM so Excel opens it as UTF-8
}))

export default router
