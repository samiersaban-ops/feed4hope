import jwt from 'jsonwebtoken'
import { query } from './db.js'

const COOKIE = 'f4h_token'
const SECRET = process.env.JWT_SECRET
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

if (!SECRET || SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a long random string in .env')
}

export function setAuthCookie(res, user) {
  const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: '7d' })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_MS,
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE)
}

export const PUBLIC_USER_FIELDS =
  'id, account_type, name, contact_person, email, phone, city, role, created_at'

// Loads the signed-in user (if any) from the database onto req.user
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE]
  if (!token) return next()
  try {
    const { id } = jwt.verify(token, SECRET)
    const { rows } = await query(`SELECT ${PUBLIC_USER_FIELDS} FROM users WHERE id = $1`, [id])
    req.user = rows[0]
  } catch {
    // invalid or expired token: treat as signed out
  }
  next()
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in first.' })
  next()
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in first.' })
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admins only.' })
  next()
}
