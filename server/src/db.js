import fs from 'node:fs/promises'
import pg from 'pg'
import bcrypt from 'bcryptjs'

// Return numbers as numbers and dates as plain 'YYYY-MM-DD' strings
pg.types.setTypeParser(20, (v) => parseInt(v, 10)) // bigint (counts)
pg.types.setTypeParser(1700, (v) => parseFloat(v)) // numeric
pg.types.setTypeParser(1082, (v) => v) // date

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

export const query = (text, params) => pool.query(text, params)

export async function initDb() {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query('SELECT 1')
      break
    } catch (err) {
      if (attempt >= 15) throw err
      console.log(`Waiting for database (attempt ${attempt})...`)
      await new Promise((r) => setTimeout(r, 2000))
    }
  }

  const schema = await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  await pool.query(schema)
  await seedAdmin()
  console.log('Database ready')
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) return

  const { rowCount } = await query('SELECT 1 FROM users WHERE email = $1', [email])
  if (rowCount) return

  const hash = await bcrypt.hash(password, 12)
  await query(
    `INSERT INTO users (account_type, name, email, password_hash, role)
     VALUES ('individual', 'Administrator', $1, $2, 'admin')`,
    [email, hash],
  )
  console.log(`Created admin account ${email}`)
}
