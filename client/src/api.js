// Small wrapper around fetch for the Feed4Hope API
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  })
  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await res.json() : null
  if (!res.ok) {
    const err = new Error(data?.error || 'Something went wrong. Please try again.')
    err.status = res.status
    err.fields = data?.fields || {}
    throw err
  }
  return data
}

const zar = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' })
const num = new Intl.NumberFormat('en-ZA', { maximumFractionDigits: 2 })

export const formatZAR = (n) => (n == null ? '' : zar.format(n))
export const formatNumber = (n) => (n == null ? '' : num.format(n))
export const formatDate = (d) =>
  d ? new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export const UNITS = ['meals', 'food parcels', 'hampers', 'kg', 'litres', 'loaves', 'items']
export const FREQUENCIES = { once: 'Once-off', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
export const ACCOUNT_TYPES = { individual: 'Individual', group: 'Group / organisation', company: 'Company' }
export const PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
  'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
]
export const STATUS_LABELS = { pledged: 'Pledged', received: 'Received', cancelled: 'Cancelled' }
