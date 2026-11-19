import { Router } from 'express'
import bcrypt from 'bcryptjs'
import rateLimit from 'express-rate-limit'
import { query } from '../db.js'
import { setAuthCookie, clearAuthCookie, PUBLIC_USER_FIELDS } from '../auth.js'
import { registerSchema, loginSchema, validate } from '../validation.js'
import { wrap } from '../util.js'

const router = Router()

// Slow down password guessing and sign-up spam
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' } })

router.post('/register', limiter, wrap(async (req, res) => {
  const data = validate(registerSchema, req.body, res)
  if (!data) return

  const exists = await query('SELECT 1 FROM users WHERE email = $1', [data.email])
  if (exists.rowCount) {
    return res.status(409).json({ error: 'That email is already registered.', fields: { email: ['Already registered - try logging in'] } })
  }

  const hash = await bcrypt.hash(data.password, 12)
  const { rows } = await query(
    `INSERT INTO users (account_type, name, contact_person, email, phone, city, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${PUBLIC_USER_FIELDS}`,
    [data.account_type, data.name, data.contact_person, data.email, data.phone, data.city, hash],
  )
  setAuthCookie(res, rows[0])
  res.status(201).json({ user: rows[0] })
}))

router.post('/login', limiter, wrap(async (req, res) => {
  const data = validate(loginSchema, req.body, res)
  if (!data) return

  const { rows } = await query(`SELECT ${PUBLIC_USER_FIELDS}, password_hash FROM users WHERE email = $1`, [data.email])
  const user = rows[0]
  const ok = user && (await bcrypt.compare(data.password, user.password_hash))
  if (!ok) return res.status(401).json({ error: 'Email or password is incorrect.' })

  delete user.password_hash
  setAuthCookie(res, user)
  res.json({ user })
}))

router.post('/logout', (_req, res) => {
  clearAuthCookie(res)
  res.json({ ok: true })
})

router.get('/me', (req, res) => {
  res.json({ user: req.user ?? null })
})

export default router
