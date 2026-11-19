import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { initDb, query } from './db.js'
import { loadUser } from './auth.js'
import { wrap } from './util.js'
import authRoutes from './routes/auth.js'
import activityRoutes from './routes/activities.js'
import donationRoutes, { yocoWebhook } from './routes/donations.js'
import adminRoutes from './routes/admin.js'
import { cardPaymentsEnabled } from './yoco.js'

const app = express()

app.use(helmet())
// Must come before express.json(): signature checks need the untouched body
app.post('/api/payments/yoco/webhook', ...yocoWebhook)
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use(loadUser)

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// What the front end can offer
app.get('/api/config', (_req, res) => res.json({ cardPayments: cardPaymentsEnabled() }))

// Headline numbers for the home page
app.get('/api/stats', wrap(async (_req, res) => {
  const { rows } = await query(
    `SELECT
       (SELECT count(*) FROM activities) AS activities,
       (SELECT coalesce(sum(quantity), 0) FROM activities WHERE unit = 'meals') AS meals,
       (SELECT coalesce(sum(people_reached), 0) FROM activities) AS people_reached,
       (SELECT count(*) FROM users WHERE role = 'user') AS members,
       (SELECT count(*) FROM donations WHERE status <> 'cancelled') AS donations`,
  )
  res.json(rows[0])
}))

app.use('/api/auth', authRoutes)
app.use('/api/activities', activityRoutes)
app.use('/api/donations', donationRoutes)
app.use('/api/admin', adminRoutes)

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }))

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' })
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' })
})

const PORT = Number(process.env.PORT) || 4000

initDb()
  .then(() => app.listen(PORT, () => console.log(`API listening on port ${PORT}`)))
  .catch((err) => {
    console.error('Failed to start:', err)
    process.exit(1)
  })
