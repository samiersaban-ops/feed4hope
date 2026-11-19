# Feed4Hope

A web app where individuals, groups and companies can:

- **Register** an account (individual, group/organisation, or company)
- **Record feeding and giving**: where, what, how much, how often and how many people are reached, with an optional map pin
- **Donate** as an individual or company, either **cash** (an EFT pledge with a reference number) or **in kind** (goods for drop-off or collection), with an optional Section 18A certificate request

Anyone can view the **public feeding map**, which shows place names, suburbs and cities only, never addresses or contact details.
**Admins** can see all members, activities and donations, mark donations as received or cancelled, and export each list to CSV.

## Running it

Requires Docker Desktop.

```powershell
cp .env.example .env    # first time only, then edit .env (see below)
docker compose up -d --build
```

Open http://localhost:5173.

| Service | Container       | What it is                          |
|---------|-----------------|-------------------------------------|
| web     | `feed4hope`     | React + Vite front end (port 5173)  |
| api     | `feed4hope-api` | Node.js / Express API               |
| db      | `feed4hope-db`  | PostgreSQL 16 (data in a Docker volume) |

Both the front end and the API reload automatically when you save a file.

Useful commands:

```powershell
docker compose logs -f api            # API output
docker compose down                   # stop everything (data is kept)
docker compose up -d --build -V       # rebuild after adding packages
```

## Configuration (.env)

| Setting | Purpose |
|---|---|
| `POSTGRES_PASSWORD` | Database password |
| `JWT_SECRET` | Long random string used to sign login sessions |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First admin account, created on startup if it doesn't exist |
| `BANK_*` | Bank details shown to donors who pledge cash |
| `DROP_OFF_ADDRESS` | Shown to donors who drop off goods |

`.env` holds secrets and is not committed to Git.

## Card payments (Yoco)

Cash donors can pay by card through Yoco's hosted checkout. The card option only appears when `YOCO_SECRET_KEY` is set; otherwise donors see EFT only.

1. In the Yoco portal, open **Sales > Payment Gateway > API keys** and copy the **test** secret key (`sk_test_...`).
2. Put it in `.env` as `YOCO_SECRET_KEY`, set `APP_URL` to the site's address, then run `docker compose up -d --force-recreate api`.
3. Register the webhook. Yoco needs a public **HTTPS** URL, so for local testing use a tunnel (for example `cloudflared tunnel --url http://localhost:5173`):
   ```powershell
   docker compose exec api node scripts/register-yoco-webhook.js https://YOUR-PUBLIC-URL/api/payments/yoco/webhook
   ```
   Put the printed `YOCO_WEBHOOK_SECRET` in `.env` and recreate the api container again.
4. Make a test donation and pay with one of Yoco's test cards. The donation becomes **Received** once Yoco's signed webhook arrives.

How it works: the API creates a Yoco checkout and sends the donor to Yoco to pay. Yoco then calls `/api/payments/yoco/webhook`, and the API checks the signature, timestamp and amount before marking the donation paid. The page donors return to only shows the status; it never marks anything paid itself.

When you're ready to go live, switch to the live secret key (`sk_live_...`) and register the webhook again with the live key.

## Project layout

```
client/   React front end (pages in client/src/pages)
server/   Express API (routes in server/src/routes, tables in server/src/schema.sql)
```

## Before going live

- Put real bank details and a drop-off address in `.env`
- Change the admin password, and set `NODE_ENV=production` so login cookies are HTTPS-only
- Build the front end for production (`npm run build`) and serve it behind HTTPS
- The map uses OpenStreetMap's public tiles, which are fine for light use; switch to a tile provider for heavy traffic
- Switch Yoco to live keys and register the live webhook
- Email confirmations and receipts are not built yet
