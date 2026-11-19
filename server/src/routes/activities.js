import { Router } from 'express'
import { query } from '../db.js'
import { requireAuth } from '../auth.js'
import { activitySchema, validate } from '../validation.js'
import { wrap } from '../util.js'

const router = Router()

// Public list: no addresses, emails or phone numbers; individuals shown by first name only
router.get('/public', wrap(async (req, res) => {
  const city = typeof req.query.city === 'string' && req.query.city.trim() ? `%${req.query.city.trim()}%` : null
  const type = ['feeding', 'giving'].includes(req.query.type) ? req.query.type : null

  const { rows } = await query(
    `SELECT a.id, a.activity_type, a.what, a.quantity, a.unit, a.people_reached, a.frequency,
            a.activity_date, a.location_name, a.suburb, a.city, a.province, a.lat, a.lng,
            u.account_type,
            CASE WHEN u.account_type = 'individual' THEN split_part(u.name, ' ', 1) ELSE u.name END AS by_name
       FROM activities a
       JOIN users u ON u.id = a.user_id
      WHERE a.is_public
        AND ($1::text IS NULL OR a.city ILIKE $1 OR a.suburb ILIKE $1)
        AND ($2::text IS NULL OR a.activity_type = $2)
      ORDER BY a.activity_date DESC, a.id DESC
      LIMIT 500`,
    [city, type],
  )
  res.json({ activities: rows })
}))

router.get('/mine', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    'SELECT * FROM activities WHERE user_id = $1 ORDER BY activity_date DESC, id DESC',
    [req.user.id],
  )
  res.json({ activities: rows })
}))

router.post('/', requireAuth, wrap(async (req, res) => {
  const d = validate(activitySchema, req.body, res)
  if (!d) return

  const { rows } = await query(
    `INSERT INTO activities (user_id, activity_type, what, quantity, unit, people_reached, frequency,
                             activity_date, location_name, address, suburb, city, province, lat, lng, is_public, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     RETURNING *`,
    [req.user.id, d.activity_type, d.what, d.quantity, d.unit, d.people_reached, d.frequency,
      d.activity_date, d.location_name, d.address, d.suburb, d.city, d.province, d.lat, d.lng, d.is_public, d.notes],
  )
  res.status(201).json({ activity: rows[0] })
}))

// Owners can delete their own records; admins can delete any
router.delete('/:id', requireAuth, wrap(async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' })

  const { rowCount } = req.user.role === 'admin'
    ? await query('DELETE FROM activities WHERE id = $1', [id])
    : await query('DELETE FROM activities WHERE id = $1 AND user_id = $2', [id, req.user.id])
  if (!rowCount) return res.status(404).json({ error: 'Not found.' })
  res.json({ ok: true })
}))

export default router
