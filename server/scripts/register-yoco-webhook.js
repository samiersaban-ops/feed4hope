// Registers Feed4Hope's webhook URL with Yoco and prints the signing secret.
// Usage (inside the api container):
//   docker compose exec api node scripts/register-yoco-webhook.js https://your-domain/api/payments/yoco/webhook
// Then put the printed secret in .env as YOCO_WEBHOOK_SECRET and restart the api.

const url = process.argv[2]
const key = process.env.YOCO_SECRET_KEY

if (!key) {
  console.error('Set YOCO_SECRET_KEY in .env first (and restart the api container).')
  process.exit(1)
}
if (!url || !/^https:\/\//.test(url)) {
  console.error('Give the public HTTPS webhook URL, e.g. https://example.org/api/payments/yoco/webhook')
  process.exit(1)
}

const res = await fetch('https://payments.yoco.com/api/webhooks', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'feed4hope', url }),
})
const data = await res.json().catch(() => ({}))

if (!res.ok) {
  console.error(`Yoco returned ${res.status}:`, data)
  process.exit(1)
}

console.log(`Webhook registered (${data.mode ?? 'unknown'} mode) for ${data.url ?? url}`)
console.log('\nAdd this line to .env, then run: docker compose restart api\n')
console.log(`YOCO_WEBHOOK_SECRET=${data.secret}`)
