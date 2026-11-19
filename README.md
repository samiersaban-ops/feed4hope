# Feed4Hope

A web app where individuals, groups and companies can:

- **Register** an account (individual, group/organisation, or company)
- **Record feeding and giving**: where, what, how much, how often and how many people are reached, with an optional map pin
- **Donate** as an individual or company: **by card** (Yoco), as an **EFT pledge** with a reference number, or **in kind** (goods for drop-off or collection), with an optional Section 18A certificate request

Anyone can view the **public feeding map**, which shows place names, suburbs and cities only, never addresses or contact details.
**Admins** can see all members, activities and donations, mark donations as received or cancelled, and export each list to CSV.

**Built with:** a React front end, a PHP 8.1+ API and MySQL, so it runs on standard Apache + PHP + MySQL hosting (cPanel etc).

```
client/     React front end (pages in client/src/pages)
api/        PHP API - one entry point (index.php), routes in api/routes, helpers in api/lib
database/   schema.sql - MySQL tables
hosting/    .htaccess for the website root
docker/     local Apache + PHP image
```

---

## Putting it on your hosting (Apache + PHP + MySQL)

Requirements: **PHP 8.1 or newer** with the `pdo_mysql`, `curl` and `mbstring` extensions (standard on most hosts), **MySQL 8 / MariaDB 10.4+**, and Apache with `mod_rewrite` (`.htaccess` allowed).

1. **Build the upload folder** on your PC (needs Docker Desktop running):
   ```powershell
   .\build-deploy.ps1
   ```
   This creates `deploy\public_html\` (the site) and `deploy\schema.sql` (the database tables).
2. **Create the database.** In your hosting control panel, create a MySQL database and a user with full rights on it. Open **phpMyAdmin**, select the database, choose **Import**, and upload `deploy\schema.sql`.
3. **Upload the site.** Upload everything *inside* `deploy\public_html\` to your website root (usually `public_html`), including the hidden `.htaccess` file.
4. **Add your settings.** On the server, copy `api/config.local.sample.php` to `api/config.local.php` and fill in:
   - the database name, user and password
   - an admin email and a strong password (the admin account is created the first time you log in with them)
   - bank details and drop-off address
   - `APP_URL`: your site's address, e.g. `https://feed4hope.org.za`
   - Yoco keys, if you're using card payments (see below)
5. **Turn on HTTPS.** Enable an SSL certificate (cPanel has a free AutoSSL option), then uncomment the "force HTTPS" lines in the root `.htaccess`.
6. Visit the site and log in with your admin email.

To update the site later, run `.\build-deploy.ps1` again and re-upload, but **don't overwrite `api/config.local.php`** on the server. If a new version changes `schema.sql`, the release notes will say what to run.

The app expects to live at the root of a domain or subdomain, such as `feed4hope.org.za` or `give.example.org`, not in a subfolder.

## Card payments (Yoco)

Cash donors can pay by card through Yoco's hosted checkout. The card option only appears once `YOCO_SECRET_KEY` is set; otherwise donors see EFT only.

1. In the Yoco portal, open **Sales > Payment Gateway > API keys** and copy the secret key. Use the test key (`sk_test_...`) first.
2. Put it in `api/config.local.php` (or `.env` locally) as `YOCO_SECRET_KEY`, and make sure `APP_URL` is your site's address.
3. Register the webhook so Yoco can confirm payments. This needs your live **HTTPS** address. Run it once from your host's terminal (cPanel > Terminal) or locally in Docker:
   ```bash
   php api/register-yoco-webhook.php https://YOUR-SITE/api/payments/yoco/webhook
   ```
   Put the printed `YOCO_WEBHOOK_SECRET` in your settings.
4. Make a test donation with a Yoco test card. It becomes **Received** once Yoco's signed webhook arrives.

How it works: the API creates a Yoco checkout and sends the donor to Yoco's page to pay. Yoco then calls `/api/payments/yoco/webhook`, and the API checks the signature, timestamp and amount before marking the donation paid. The page donors return to only shows the status; it never marks anything paid itself.

To go live, switch to the live key (`sk_live_...`) and register the webhook again with that key.

---

## Local development (Docker)

Docker mirrors the hosting setup: Apache + PHP 8.3 + MySQL 8, plus the React dev server with live reload.

```powershell
cp .env.example .env      # first time only, then fill in .env
docker compose up -d --build
```

Open http://localhost:5173.

| Service | Container       | What it is |
|---------|-----------------|------------|
| web     | `feed4hope`     | React dev server (port 5173); passes `/api` to the api container |
| api     | `feed4hope-api` | Apache + PHP serving `api/` |
| db      | `feed4hope-db`  | MySQL 8; `database/schema.sql` loads automatically on first start |

PHP changes take effect immediately, and front-end changes reload the browser.

```powershell
docker compose logs -f api            # PHP errors and Apache log
docker compose down                   # stop (data is kept)
docker compose down -v                # stop and DELETE the local database
```

Settings come from environment variables (`.env` in Docker) first, then `api/config.local.php`. Both hold secrets and are kept out of Git.

## Still to do before launch

- Real bank details and drop-off address in the settings
- Yoco live keys and live webhook
- Email confirmations and receipts are not built yet
- The fonts load from Google Fonts and the map uses OpenStreetMap's public tiles, which are fine for light use
