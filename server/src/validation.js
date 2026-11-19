import { z } from 'zod'

const blank = (v) => v === '' || v === null || v === undefined
const toNumber = (v) => (blank(v) ? undefined : Number(v))
const nullable = (v) => v ?? null

const reqText = (max = 200) =>
  z.string({ required_error: 'Required' }).trim().min(1, 'Required').max(max, `Max ${max} characters`)

const optText = (max = 200) =>
  z.preprocess((v) => (blank(v) ? undefined : v), z.string().trim().max(max, `Max ${max} characters`).optional())
    .transform((v) => (v ? v : null))

const optNumber = (min, max, int = false) => {
  let n = z.number({ invalid_type_error: 'Must be a number' }).min(min).max(max)
  if (int) n = n.int('Must be a whole number')
  return z.preprocess(toNumber, n.optional()).transform(nullable)
}

const reqPositive = z.preprocess(
  toNumber,
  z.number({ required_error: 'Required', invalid_type_error: 'Must be a number' })
    .positive('Must be more than 0')
    .max(1e9),
)

const email = z.string({ required_error: 'Required' }).trim().toLowerCase().email('Enter a valid email').max(200)

export const registerSchema = z
  .object({
    account_type: z.enum(['individual', 'group', 'company'], { errorMap: () => ({ message: 'Choose one' }) }),
    name: reqText(120),
    contact_person: optText(120),
    email,
    phone: optText(40),
    city: optText(80),
    password: z.string({ required_error: 'Required' }).min(8, 'At least 8 characters').max(200),
  })
  .refine((d) => d.account_type === 'individual' || d.contact_person, {
    path: ['contact_person'],
    message: 'Required for groups and companies',
  })

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: 'Required' }).min(1, 'Required'),
})

export const activitySchema = z.object({
  activity_type: z.enum(['feeding', 'giving'], { errorMap: () => ({ message: 'Choose one' }) }),
  what: reqText(200),
  quantity: reqPositive,
  unit: reqText(40),
  people_reached: optNumber(0, 1e8, true),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly']).default('once'),
  activity_date: z.string({ required_error: 'Pick a date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
  location_name: reqText(150),
  address: optText(250),
  suburb: optText(100),
  city: reqText(100),
  province: optText(60),
  lat: optNumber(-90, 90),
  lng: optNumber(-180, 180),
  is_public: z.boolean().default(true),
  notes: optText(1000),
})

export const donationSchema = z
  .object({
    donor_type: z.enum(['individual', 'company'], { errorMap: () => ({ message: 'Choose one' }) }),
    donor_name: reqText(150),
    contact_person: optText(120),
    email,
    phone: optText(40),
    donation_kind: z.enum(['cash', 'in_kind'], { errorMap: () => ({ message: 'Choose one' }) }),
    payment_method: z.enum(['eft', 'card']).default('eft'),
    amount: optNumber(0, 1e9),
    items: optText(500),
    quantity: optNumber(0, 1e9),
    unit: optText(40),
    estimated_value: optNumber(0, 1e9),
    delivery_method: z
      .preprocess((v) => (blank(v) ? undefined : v), z.enum(['drop_off', 'collection']).optional())
      .transform(nullable),
    collection_address: optText(300),
    wants_tax_certificate: z.boolean().default(false),
    tax_number: optText(40),
    notes: optText(1000),
  })
  .superRefine((d, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (d.donor_type === 'company' && !d.contact_person) issue('contact_person', 'Required for companies')
    if (d.donation_kind === 'cash' && !(d.amount > 0)) issue('amount', 'Enter an amount')
    if (d.donation_kind === 'cash' && d.payment_method === 'card' && d.amount > 0 && d.amount < 5) {
      issue('amount', 'Card donations must be at least R5')
    }
    if (d.donation_kind === 'cash' && d.payment_method === 'card' && d.amount > 500000) {
      issue('amount', 'For donations over R500 000 please use EFT')
    }
    if (d.donation_kind === 'in_kind') {
      if (!d.items) issue('items', 'Tell us what you are giving')
      if (!d.delivery_method) issue('delivery_method', 'Choose drop-off or collection')
      if (d.delivery_method === 'collection' && !d.collection_address) {
        issue('collection_address', 'Where should we collect from?')
      }
    }
  })

export const donationStatusSchema = z.object({
  status: z.enum(['pledged', 'received', 'cancelled']),
})

// Validates req.body; on failure sends a 400 with per-field messages and returns null
export function validate(schema, body, res) {
  const result = schema.safeParse(body ?? {})
  if (!result.success) {
    res.status(400).json({ error: 'Please check the highlighted fields.', fields: result.error.flatten().fieldErrors })
    return null
  }
  return result.data
}
