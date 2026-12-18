# Angel's Touch — Next.js storefront

The Angel's Touch online shop — a **Next.js 15 + TypeScript** application. It runs
on **Vercel**, stores data in **PostgreSQL** (Vercel Postgres or Neon), and keeps
uploaded product images in **Vercel Blob**.

This folder is the complete application; the original PHP/MySQL codebase has been
retired.

## Features

- Storefront: home, scented candles, ceramic mugs, product details, search
- Cart shared by cookies, checkout with **online payment (PayMongo)**, **manual
  GCash** or cash on delivery, delivery fee rules, order confirmation
- Online payment: hosted PayMongo checkout (GCash, Maya, card, QR Ph), signed
  webhook, automatic "paid" status and a retry link for unfinished payments
- Manual GCash flow: send money to the studio, upload the receipt + reference
  number, admin verifies it (private receipt storage, audit trail, refunds)
- Customer accounts: register, sign in, profile/password, order history,
  order tracking and cancellation
- Verified reviews (only customers who bought may review; admin moderation)
- Contact form and newsletter sign-up
- Admin panel: dashboard, orders, products, inventory, customers, reviews,
  messages
- Product variants (candle sizes / mug colours), gallery images and stock
- Uploads to Vercel Blob in production, with a local `/public/uploads` fallback
  for development

## Stack

| Layer     | Choice                                                   |
| --------- | -------------------------------------------------------- |
| Framework | Next.js 15 (App Router, Server Actions, TypeScript)      |
| Styling   | Tailwind CSS v4 + custom brand tokens in `globals.css`   |
| Database  | PostgreSQL via Prisma ORM                                |
| Auth      | Signed `jose` cookie (`at_session`) + `bcryptjs` hashes  |
| Cart      | Signed `jose` cookie (`at_cart`)                         |
| Images    | Vercel Blob (`@vercel/blob`) or local uploads            |
| Hosting   | Vercel                                                   |

## Requirements

- Node.js 20 or newer (22+ recommended)
- A PostgreSQL database (Vercel Postgres, Neon, or any hosted Postgres)
- Optional: a Vercel Blob store for image uploads in production

## Local development

```bash
cd web
npm install
cp .env.example .env
# edit .env and set DATABASE_URL and AUTH_SECRET
npm run db:push     # create the tables
npm run db:seed     # demo catalogue, accounts, reviews
npm run dev
```

Open <http://localhost:3000>.

### Demo accounts

| Role     | Email                    | Password     |
| -------- | ------------------------ | ------------ |
| Admin    | `admin@angelstouch.test` | `Admin@123`  |
| Customer | `demo@angelstouch.test`  | `Demo@1234`  |

> `npm run db:seed` truncates every table before inserting demo data. Never run
> it against a database that contains real orders.

## Environment variables

| Variable                | Required | Purpose                                                    |
| ----------------------- | -------- | ---------------------------------------------------------- |
| `DATABASE_URL`          | Yes      | Pooled PostgreSQL connection string (use `sslmode=require`) |
| `AUTH_SECRET`           | Yes      | Signs session and cart cookies — 32+ random characters     |
| `GCASH_ACCOUNT_NAME`    | GCash    | Name shown on the payment instructions                     |
| `GCASH_ACCOUNT_NUMBER`  | GCash    | Receiving GCash number shown to customers                  |
| `GCASH_QR_IMAGE`        | No       | Optional QR image (hosted URL or `/images/...`)            |
| `PAYMONGO_SECRET_KEY`   | Online   | Secret key from PayMongo; enables the online payment option |
| `PAYMONGO_WEBHOOK_SECRET` | Online | Endpoint secret used to verify PayMongo webhooks           |
| `NEXT_PUBLIC_SITE_URL`  | Prod     | Public site address, used for the after-payment return links |
| `BLOB_READ_WRITE_TOKEN` | Prod     | Enables Vercel Blob uploads; local dev falls back to files |

Leave both GCash values empty to hide the manual GCash option and offer cash on
delivery only. That payment is **manual**: customers send money in the GCash app
and upload a screenshot. No GCash merchant API keys are needed, and the app never
asks for a customer's MPIN, OTP or password.

Leave `PAYMONGO_SECRET_KEY` empty to hide the **Pay online now** option. When both the key and webhook secret
are set for the correct environment, checkout creates a PayMongo Checkout Session and sends the customer to
PayMongo's page. PayMongo then calls `POST /api/payments/paymongo`; the app checks
the `Paymongo-Signature` header with `PAYMONGO_WEBHOOK_SECRET` before it marks the
order paid. Card data never reaches this server.

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deploying to Vercel

1. Push this project to a Git repository (Vercel will not deploy `node_modules`
   or `.next`; both are ignored).
2. In Vercel, **Add New → Project** and import the repository, then set the
   project root to `web`.
3. Add a **Postgres** database from the Vercel Marketplace (Neon works too) and
   connect it to the project. This sets `DATABASE_URL` automatically.
4. Add an **AUTH_SECRET** environment variable (32+ random characters).
   Production refuses to start with a missing or short secret.
5. Add `GCASH_ACCOUNT_NAME` and `GCASH_ACCOUNT_NUMBER` for the studio's real
   GCash account, and optionally `GCASH_QR_IMAGE`.
5b. For online payment, add the PayMongo keys and the public site URL (see below).
6. Optional: create a **Blob** store in the project and connect it so
   `BLOB_READ_WRITE_TOKEN` is available. Without it, uploaded files go to the
   local filesystem, which is read-only/ephemeral on Vercel — enable Blob before
   uploading real product images.
7. Apply the schema and seed the first data against the production database from
   your machine:

   ```bash
   cd angels-touch/web
   # copy the production pooled connection string into DATABASE_URL
   DATABASE_URL="postgresql://..." npm run db:push
   DATABASE_URL="postgresql://..." npm run db:seed
   ```

   The seed is destructive; run it once on an empty database. After that, manage
   the catalogue from the admin panel.
8. Deploy. The build command already runs `prisma generate && next build`.

> Do not run `db:seed` on a database with live orders. `db:push` is safe to run
> again when the schema changes.

## Admin panel

Sign in with the admin account, then open `/admin`.

- **Dashboard** — sales, 14-day chart, order status mix, recent orders, low stock
- **Orders** — search/filter, update status, timeline notes, verify/reject GCash
  receipts (private viewer + audit trail), record refunds, mark COD cash
  collected; stock is restored when an order is cancelled and re-reserved when it
  is un-cancelled
- **Products** — create/edit candles and mugs, variants, gallery, visibility,
  archive/delete
- **Inventory** — edit product and variant stock, low-stock views
- **Customers** — order history, internal notes, block/restore checkout access
- **Reviews** — publish/unpublish/delete (only approved reviews reach the site)
- **Messages** — contact inbox and newsletter subscriber list

Only products with status `active` appear in the storefront.

## Scripts

| Command             | Description                                  |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Development server                           |
| `npm run build`     | `prisma generate` + production build         |
| `npm start`         | Start the production build                   |
| `npm run typecheck` | TypeScript check                             |
| `npm run db:push`   | Push the Prisma schema to the database       |
| `npm run db:seed`   | Reset and load demo data (destructive)       |
| `npm run db:studio` | Prisma Studio                                |

## Notes

- Legacy PHP URLs (`/candles.php`, `/admin/orders.php`, …) are permanently
  redirected to their new routes in `next.config.ts`.
- Prices are stored as `Decimal(10,2)`; the display currency is `₱`.
- Delivery is a flat `₱75`, free for orders of `₱1,500` or more.
- Payment is online (PayMongo hosted checkout), GCash (manual receipt
  verification) or cash on delivery. Card details never reach this server.
- Set up online payment: in PayMongo, copy the secret key to
  `PAYMONGO_SECRET_KEY`, then add a webhook endpoint
  `https://your-site/api/payments/paymongo` for the event
  `checkout_session.payment.paid` and copy its secret to
  `PAYMONGO_WEBHOOK_SECRET`. Set `NEXT_PUBLIC_SITE_URL` to the public address.
  Use the `sk_test_` keys first; no real money moves in test mode.
- Receipts are stored as bytes in Postgres and served only through `/proof/[id]`
  to the order's owner or an admin — never from `public/`.
- Admin pages are `noindex`, and all admin server actions call `requireAdmin()`.
- See `SECURITY.md` for the hardening notes, the audit findings and the
  remaining recommendations.

## Payment confirmations

Use a separate test database and PayMongo test credentials in staging. Production on Vercel accepts only live keys. Set NEXT_PUBLIC_SITE_URL to the shop origin. Register checkout_session.payment.paid at https://angels-touch-kappa.vercel.app/api/payments/paymongo in production and save PAYMONGO_SECRET_KEY and PAYMONGO_WEBHOOK_SECRET as server-only variables. Redeploy after changes. Never commit credentials.

PayMongo sends hosted checkout receipts. For optional cash and manual GCash receipts, configure RESEND_API_KEY and RECEIPT_FROM_EMAIL (a bare address on a verified sending domain) in production. PAYMENT_ALERT_EMAIL is optional and enables separate shop notifications for confirmed payments. No customer address, phone number, or proof image is included in shop alerts.

After payment, open Admin → Orders → order details. Check the audit trail for email service acceptance. This does not guarantee inbox delivery. Retry outstanding messages or open a draft to send manually. If a payment arrived on a cancelled order, reconcile it with the provider before further action. Recording a refund in the shop does not transfer funds.
