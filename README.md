# BlackHole MarketPlace

**Your Digital Gaming Store.**

A complete, production-shaped digital marketplace for Minecraft accounts, Minecraft capes and Discord Nitro — built with React, a Hono API on Cloudflare Workers, D1 (SQLite) and R2, with gateway-verified payments and a signed-cookie admin dashboard.

Palette is locked to three colours: Cream `#EDE2CC`, Ink `#171717`, Burnt Orange `#B95624`.

The supplied logo artwork (`public/images/logo-source.webp`) is converted into a duotone Ink + Burnt Orange
tile (`logo-mark.png`), favicon and touch icon by `npm run logo`, so the mark keeps its exact shape and depth
without adding a fourth colour.

---

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + Vite, hand-written CSS design system, custom History-API router |
| API | Hono on Cloudflare Workers (`worker/index.ts`) |
| Database | Cloudflare D1 (`DB` binding), schema + seed created on first boot |
| Media | Cloudflare R2 (`FILES` binding) for admin image uploads |
| Payments | Automatic bKash through Droplo Pay, automatic Litecoin detection on-chain, and a manual TrxID/txid fallback for both (gateway code for SSLCommerz/aamarPay remains available but is off by default) |
| Auth | Admin email + PBKDF2-SHA256 password hash, HMAC-signed HTTP-only session cookie |

No secrets live in the frontend bundle. The browser never decides that a payment succeeded.

---

## Run it locally

```bash
npm install
npm run art      # regenerate the on-brand SVG product artwork (already committed)
npm run logo     # rebuild the logo tiles + favicons from public/images/logo-source.webp

# Product shots live in public/images/art (one per catalogue item). A product with no
# uploaded image falls back to the artwork for its category (account, cape or Discord).
npm run build    # build the SPA into dist/
npm run worker   # wrangler dev on 0.0.0.0:3000, serving dist/ + /api
```

Open `http://localhost:3000`.

For frontend hot reload, run `npm run dev` (Vite on 5173, proxying `/api` to 3000) alongside `npm run worker`.

Local D1/R2 data is simulated by Miniflare under `.wrangler/state`. Delete that folder to reset the store
(schema and the seeded catalogue are recreated on the next request).

### First-run admin

Visit `/blackhole`. The dashboard is unlisted — there is no Admin link anywhere on the storefront, and `/admin`
returns the normal 404 page. While no admin exists, a one-time setup screen asks for an email and a password
(minimum 10 characters). As soon as the account is created the setup endpoint returns `403` forever — there is
no second setup window.

On a public deployment that window is locked by design: set `ADMIN_EMAIL` + `ADMIN_PASSWORD` before first boot (the
account is created automatically), or set `ADMIN_SETUP_TOKEN` and type it into the setup screen. With neither set, a
request that carries a platform client-IP header is refused, so a stranger cannot claim the store. Local development
without those headers can still use the form. Setup attempts are rate limited.

---

## Environment variables

Copy `.dev.vars.example` to `.dev.vars` for local `wrangler dev`, or add the same names as project secrets /
Worker secrets in production. `.dev.vars` is git-ignored.

| Name | Purpose |
| --- | --- |
| `APP_ORIGIN` | Public origin used to build gateway callback URLs (recommended in production) |
| `SESSION_SECRET` | Extra secret for signing admin session cookies (a random one is stored in D1 if omitted) |
| `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASSWORD` | SSLCommerz merchant credentials |
| `SSLCOMMERZ_SANDBOX` | `true` (default) uses the sandbox host |
| `AAMARPAY_STORE_ID` / `AAMARPAY_SIGNATURE_KEY` | aamarPay merchant credentials |
| `AAMARPAY_SANDBOX` | `true` (default) uses the sandbox host |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Database for the Vercel function (`server/handler.ts`). Required in production; the Worker uses the D1 `DB` binding instead |
| `BKASH_NUMBER` | bKash Send Money number shown at checkout, and the fallback when the gateway is down (public receiving detail) |
| `DROPLO_API_KEY` | Droplo Pay API key. Turns on automatic bKash payment; without it the store stays on manual bKash |
| `DROPLO_BASE_URL` | Droplo Pay API base, default `https://blackhole.droplo.online` |
| `LTC_ADDRESS` | Your Litecoin wallet address; enables the Litecoin option (public receiving detail) |
| `USD_BDT_RATE` | BDT per US dollar, default `134`. Litecoin pricing counts ৳134 as $1 |
| `LTC_USD_RATE` | Optional fixed USD price of 1 LTC. When empty, the live CoinGecko price is used with a 5 minute cache |
| `USDT_BDT_RATE` | BDT per USDT for the approximate USDT display price. Display only — checkout always charges BDT |
| `LTC_CONFIRMATIONS` | On-chain confirmations required, default `1` (~2.5 min) |
| `LTC_EXPLORER_API` | Explorer API override, default `https://litecoinspace.org/api` |
| `RESEND_API_KEY` / `RESEND_FROM` | Optional transactional email for order confirmations |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First-boot admin bootstrap (recommended before publishing) |
| `ADMIN_SETUP_TOKEN` | Alternative to the bootstrap: the one-time `/blackhole` setup form requires this token |
| `SUPPORT_EMAIL` | Support address shown by the storefront API (optional) |

Automatic bKash needs `DROPLO_API_KEY`. Automatic Litecoin needs `LTC_ADDRESS`. Checkout stays enabled without them,
but the server refuses to start that payment and shows a precise message instead of faking success.

### Optional merchant-gateway callbacks

Only needed if you later enable SSLCommerz or aamarPay with real merchant credentials. Register these URLs in the
merchant panel (replace with your deployed origin):

- SSLCommerz IPN: `https://<origin>/api/webhooks/sslcommerz`
- aamarPay IPN: `https://<origin>/api/webhooks/aamarpay`

Droplo needs no panel work for basic use: every payment page the store creates already carries the webhook URL
`https://<origin>/api/webhooks/droplo` and the return URL of that order.

### Automatic bKash payment (Droplo Pay)

1. `POST /api/orders` recomputes every price and total from the database — client totals are ignored. When the
   buyer picks bKash and `DROPLO_API_KEY` is set, the server makes a Droplo payment page, saves its invoice id on
   the order (`payment_invoice_id`) and returns `redirectUrl`. The browser goes straight to that page.
2. The buyer pays on the bKash page and comes back to `/pay/manual?order=…&token=…&invoice_id=…`. The page calls
   `POST /api/orders/:id/bkash-check` and repeats the call every 20 seconds. The server asks Droplo for the truth
   and settles the order with `fulfilOrder` only when the status is `COMPLETED` and the amount covers the order.
3. The Droplo webhook `POST /api/webhooks/droplo` runs the same check, so an order can be released even if the
   buyer closes the tab.
4. A cancelled or never-started payment shows **Payment was not started**. `POST /api/orders/:id/bkash-start`
   makes a new payment page for that order, saves the new invoice id and returns its link; the **Start bKash
   payment** button on the payment page uses it.
5. If the gateway fails, the order still exists: the buyer can send the total to `BKASH_NUMBER` by hand and submit
   the TrxID. A Droplo error never breaks checkout, payment or delivery.

### Automatic Litecoin payment

1. `POST /api/orders/:id/pay` prices the order in LTC: the BDT total ÷ `USD_BDT_RATE` gives US dollars, and that is
   divided by the LTC dollar price (live CoinGecko with a 5 minute cache, or a fixed `LTC_USD_RATE`). The amount is
   rounded up to one satoshi.
2. The server watches the wallet address. `/pay/manual` calls `POST /api/orders/:id/crypto-watch` every 20 seconds;
   a matching transfer with `LTC_CONFIRMATIONS` confirmations releases the order by itself.
3. Entering the transaction ID is optional: `POST /api/orders/:id/crypto-check` checks one txid straight away.
4. Sending BTC/USDT to the Litecoin address loses the funds (warned on the payment page).

### Manual fallback (bKash + Litecoin)

1. The buyer sends the exact total to `BKASH_NUMBER` or `LTC_ADDRESS` and submits the TrxID or txid to
   `POST /api/orders/:id/manual`. That only records the claim; it never marks the order paid.
2. An admin checks the reference against the bKash statement or Litecoin wallet and presses **Mark paid &
   deliver** in the order drawer. That calls `fulfilOrder`, which is idempotent and releases keys/links.
3. A transaction reference can only settle one order, and no client-side "I paid" flag is trusted.

Products with delivery type **key** take their inventory from unused delivery keys, not from the stock number: a
product with no keys added shows as sold out and cannot be ordered. Add Nitro gift/promo links under
`/blackhole` → Products → **Keys** before selling them. Stock is also reserved for unpaid orders from the last 24
hours, so two buyers cannot both take the last unit; older abandoned orders stop holding it.

### Prices, USDT display and coupon codes

- Product prices are stored in BDT. When `USDT_BDT_RATE` is set, product cards and product pages also show an
  approximate USDT price (`price / USDT_BDT_RATE`). USDT is display-only — checkout still takes BDT by bKash or
  Litecoin.
- Coupon codes are managed at `/blackhole` → **Coupons**. A code can be a percentage or a fixed BDT amount, with
  an optional minimum subtotal, usage limit and expiry date. Pause, edit or delete codes from the same tab.
- `POST /api/coupons/validate` previews a discount at checkout. `POST /api/orders` recomputes it from the
  database, stores `discount` and `coupon_code` on the order, and uses the discounted total for payment. A use is
  reserved atomically when the order is placed, so two checkouts cannot exceed a usage limit; cancelling or
  refunding the order gives the use back. An abandoned unpaid order keeps its reserved use until an admin cancels it.

---

## Catalogue (seeded)

| Product | Category | Price |
| --- | --- | --- |
| Minecraft Account | Accounts | ৳800 |
| Copper Cape | Capes | ৳15 |
| Aurora Cape | Capes | ৳15 |
| Home Cape | Capes | ৳30 |
| Builder Cape | Capes | ৳15 |
| OptiFine Cape | Capes | ৳35 |
| Menace Cape | Capes | ৳200 |
| Purple Heart Cape | Capes | ৳1,300 |
| 1 Month Nitro Gift Link | Discord | ৳800 |
| 3 Month Nitro Promo | Discord | ৳300 |
| 3 Month Nitro Promo — Link Only | Discord | ৳100 |

Prices are whole Bangladeshi Taka, stored as integers. The seed only runs once (guarded by a
`schema_version` marker), so editorial changes in the admin dashboard are safe.

---

## Admin dashboard (`/blackhole`)

- Revenue, paid/pending order counts, 14-day revenue chart, top products, low-stock list
- Product create/edit/delete, price and stock changes, visibility, featured flag, delivery type
- Product image upload to R2 (PNG/JPEG/WebP/GIF, max 3 MB) or any external image URL
- Delivery key/link inventory per product, handed out automatically on verified payment
- Order search by ID, email or name; fulfilment status updates; refunds (paid orders only) with stock restore
- Support tickets with replies and statuses
- Email outbox visibility (queued when no email provider is configured)

A bKash or Litecoin order is marked **paid** by the server only after a server-to-server check: Droplo reports the
invoice `COMPLETED`, or the explorer finds a matching transfer with enough confirmations. An admin can also settle a
manual claim in the order drawer. The refund action records the event and returns stock to inventory; refunds are
paid out from the bKash number or Litecoin wallet by hand after review.

---

## Security model

- Admin passwords: PBKDF2-SHA256, 120,000 iterations, per-user salt, constant-time comparison.
- Sessions: HMAC-signed, HTTP-only, `SameSite=Lax`, 12-hour expiry, `Secure` on HTTPS.
- Login throttling: 8 failed attempts per IP+email per 15 minutes.
- Manual payment claims: 10 submissions per IP per 10 minutes, counted in `rate_limits` and rejected with `429`.
- Automatic bKash: 60 invoice checks per IP per 10 minutes, and 10 new payment pages per IP per 10 minutes.
- Payments: amount/currency checked against the database order after server-to-server verification; webhook
  replay protection; no raw card data ever stored; gateway credentials never reach the browser.
- Digital goods: delivery keys and links are only returned with the order's private access token or the matching
  checkout email.
- Uploads: type + size validated; SVG is rejected. R2 objects are served with immutable caching.
- No password or Microsoft/Discord credential is ever requested by the flow.

---

## Deploying

The Worker expects two bindings:

- `DB` — a D1 database
- `FILES` — an R2 bucket (for admin uploads)
- `ASSETS` — provided automatically by Cloudflare assets / Freebuff Sites

Build the frontend (`npm run build`), deploy the Worker with `worker/index.ts` as the entrypoint and `dist/` as
the static asset directory, then add the secrets above and open `/blackhole` once to create the administrator.

On Freebuff Sites: create/publish the project, provision D1 as `DB` and R2 as `FILES`, then deploy. Reproducible
build for the deployer:

```bash
npm run build        # SPA into dist/
npm run build:worker # bundles worker/index.ts into dist-worker/index.js
git add -A && git commit -m "build"   # the deployer reads files from the working tree
```

`deploy.json` at the repository root is the deployment manifest: it points at `dist-worker/index.js`, serves
`dist/` as static assets, and keeps API routes in the Worker. Set `ADMIN_EMAIL` + `ADMIN_PASSWORD` (or
`ADMIN_SETUP_TOKEN`) and the payment details before the first publish.

The manifest carries only the entrypoint, compatibility date and assets. It does **not** carry `[vars]` or
`compatibility_flags` from `wrangler.toml`, so:

- keep the Worker free of Node built-ins — do not add `nodejs_compat`, because its `unenv` polyfills import
  `node:stream`/`node:net` and Cloudflare rejects the upload at startup;
- add every setting from the `[vars]` block (`APP_NAME`, `PAYMENTS_MODE`, `BKASH_NUMBER`, `LTC_ADDRESS`,
  `USD_BDT_RATE`, `LTC_USD_RATE`, `USDT_BDT_RATE`) and the secrets (`DROPLO_API_KEY`, `DROPLO_BASE_URL`,
  `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) as a project secret/environment variable too, or the deployed store
  shows no payment details, no USDT price, and automatic bKash stays off;
- the asset layer answers `/index.html` with a 307 to `/` on the edge but 404s `/` locally, which is why the SPA
  fallback in `worker/index.ts` tries both documents.

---

## Self-hosting on your own Cloudflare account (free, 24/7)

On Freebuff Sites the environment belongs to the platform. It can be unpublished from outside the project, and
while it is, every URL answers a plain `Not found`. Running the same code on your own Cloudflare account removes
that middle layer: the Worker is always on, nothing sleeps, there is no watermark, and the free plan covers this
store by a wide margin.

| Free-plan limit | Allowance | This store |
| --- | --- | --- |
| Worker requests | 100,000 / day | ~200 / day |
| Worker CPU per request | 10 ms | ~2 ms; only the `/blackhole` login is heavy |
| D1 | 5 GB per account, 500 MB per database, 5M rows read + 100k written per day | a few MB |
| R2 | 10 GB stored, free egress | under 1 MB |
| Static assets | unlimited, not billed as requests | ~1.3 MB `dist/` |
| Custom domain | included, free TLS | `blackhole.flerix.cc` |

No card is required for the free plan, and static requests do not count against the 100,000.

### 1. Point the CLI at your own account

```bash
npm ci
npx wrangler login          # opens the browser once
npx wrangler whoami         # must name your account, not a platform one
```

On a headless machine, skip `login` and export `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, D1: Edit,
R2: Edit, plus Zone: DNS: Edit if you add the domain from the CLI) and `CLOUDFLARE_ACCOUNT_ID`.

### 2. Create the two bindings

```bash
npx wrangler d1 create blackhole-db
npx wrangler r2 bucket create blackhole-media
```

Copy the `database_id` printed by the first command into `wrangler.toml`, replacing the all-zero placeholder:

```toml
[[d1_databases]]
binding = "DB"
database_name = "blackhole-db"
database_id = "<the id from the command above>"
```

The bucket name already matches `bucket_name = "blackhole-media"`. The schema and the seeded catalogue are
created by the Worker on the first request, so no migration step is needed.

### 3. Build and set the secrets

```bash
npm run build
npx wrangler secret put SESSION_SECRET     # e.g. openssl rand -hex 32
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD      # 10+ characters
```

Set `ADMIN_EMAIL` + `ADMIN_PASSWORD` **before the first request**, so the one-time `/blackhole` setup window is
closed from the moment the site is reachable. Optional secrets: `RESEND_API_KEY`, `RESEND_FROM`,
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `AAMARPAY_STORE_ID`, `AAMARPAY_SIGNATURE_KEY`. To set several
at once, use `npx wrangler secret bulk secrets.json` and delete the file afterwards.

The public settings (`APP_NAME`, `PAYMENTS_MODE`, `BKASH_NUMBER`, `LTC_ADDRESS`, `USD_BDT_RATE`, `LTC_USD_RATE`,
`USDT_BDT_RATE`) already live in the `[vars]` block of `wrangler.toml`. `wrangler deploy` applies that file in full, so unlike the
Freebuff manifest they do not need to be duplicated as secrets, and `compatibility_flags` such as `nodejs_compat`
would apply here too. Keep the Worker free of Node built-ins anyway.

### 4. Deploy

```bash
npx wrangler deploy
```

This uploads the bundled Worker (`main = "worker/index.ts"`) with `dist/` as its static assets and prints a
`https://blackhole-marketplace.<your-subdomain>.workers.dev` URL that works immediately.

### 5. Attach `blackhole.flerix.cc`

If the `flerix.cc` zone is in the same Cloudflare account, add the route to `wrangler.toml` and redeploy:

```toml
[[routes]]
pattern = "blackhole.flerix.cc"
custom_domain = true
```

Otherwise use **Workers & Pages → blackhole-marketplace → Settings → Domains & Routes → Add custom domain**, which
creates the DNS record for you. Then delete the old CNAME that points at the Freebuff hostname (currently
`*.customers.freebuff.site`) so the two do not fight over the name.

### 6. Verify

```bash
curl -s https://blackhole.flerix.cc/api/health
# {"ok":true,"database":true,"media":true,"session":true}
```

A `database: false` means the `DB` id in `wrangler.toml` was not replaced; `media: false` means the bucket is
missing or not bound as `FILES`.

### 7. Data and accounts

A fresh database seeds the catalogue and nothing else: add products, images, delivery keys and coupons in
`/blackhole`. The Freebuff-provisioned D1 cannot be exported from a chat that has no credentials for it — if you
have real orders there, ask Freebuff support for a `wrangler d1 export` dump and import it into the new database
with `npx wrangler d1 execute blackhole-db --file dump.sql --remote` before opening the store.

Once the domain resolves to your own Worker, publishing is no longer a separate step that something else can undo:
a deploy replaces the live version, and only your account (or the free daily request limit) can take it offline.

### If the admin login ever fails with error 1102

That is the 10 ms CPU limit on the free plan, and the PBKDF2 login is the only route that can reach it. Lower
`PBKDF2_ITERATIONS` in `worker/auth.ts` (for example to `30_000`; verification reads the count from each stored
hash, so existing passwords keep working and the floor is 10,000), or move to Workers Paid ($5/month) and raise
the limit. Nothing else in the app is affected.

### 8. Discord order alerts

The store posts a message to Discord in three cases: a new order is placed, a buyer submits a bKash TrxID or a
Litecoin txid and wants it checked, and a payment is verified and the order is delivered. All three use the same
channel. Pick one connection:

**Option A - bot (recommended)**

1. Open <https://discord.com/developers/applications> and press **New Application**.
2. Open **Bot**, press **Reset Token**, and copy the token. This is `DISCORD_BOT_TOKEN`.
3. Open **OAuth2 -> URL Generator**, tick `bot`, then tick the **Send Messages** permission. Open the generated
   URL, pick your server, and approve.
4. In Discord, enable **Settings -> Advanced -> Developer Mode**, right-click your orders channel, and choose
   **Copy Channel ID**. This is `DISCORD_CHANNEL_ID`.

**Option B - channel webhook (no bot)**

1. In Discord, open the channel settings -> **Integrations** -> **Webhooks** -> **New Webhook**.
2. Press **Copy Webhook URL**. This is `DISCORD_WEBHOOK_URL`.

Set the values in the server environment (Vercel -> Settings -> Environment Variables, or Freebuff project
secrets), then redeploy. Open `/blackhole` -> **Overview**: the Discord alerts card shows *Bot connected* or
*Webhook connected*. Press **Send test alert** to confirm the channel receives a message.

If Discord is not configured, nothing is sent and checkout works as before. A Discord failure never blocks an
order, a payment claim or a delivery. A payment still reaches the dashboard even when the alert fails.

---

## Known limits

- Automatic detection depends on Droplo (bKash) and a public explorer (Litecoin). If either is down or slow, the
  order keeps its manual path: the buyer can send by hand and submit the TrxID/txid, and an admin settles it.
- A real bKash payment through Droplo and a real Litecoin transfer were not exercised in this repository; the
  routes, the invoice check, the webhook and the manual fallback were tested locally.
- Refunds are recorded and restocked in the dashboard; the actual refund transfer is sent from the bKash number or
  Litecoin wallet by hand.
- Order confirmation email requires `RESEND_API_KEY`; otherwise the confirmation is stored in `email_outbox`, shown
  on the order page, and visible in the dashboard's **Emails** tab. Setting a provider key is the only remaining
  step to actually send those messages.
- Support-ticket replies are kept on the ticket; they are not emailed to the customer automatically.
# BlackHole-Store
