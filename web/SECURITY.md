# Security notes — Angel's Touch

Last reviewed: 13 December 2026

This document records the security review of the Next.js storefront, the fixes
that shipped with the GCash payment feature, and the risks that still need an
operational decision. It is not a warranty that the site is unbreakable.

## Payment model (GCash)

GCash is implemented as a **manual send-money + proof-of-payment flow**, because
a GCash merchant API requires business onboarding and API credentials.

1. Checkout asks for GCash or cash on delivery. The order total is always
   recalculated on the server from database prices — the browser cannot submit a
   price.
2. A GCash order is created with `paymentStatus = awaiting_payment`. Stock is
   reserved at the same time as a COD order.
3. The customer sends the exact total in the GCash app, then uploads a receipt
   screenshot plus the receipt's reference number.
4. Receipts are validated by file signature (not by the client MIME type), capped
   at 5 MB, and stored as bytes in Postgres. They are **not** written to
   `public/`, so they cannot be fetched by guessing a path.
5. `GET /proof/[id]` is the only reader. It requires a signed-in session and
   allows either the order owner or an admin. Everyone else gets a 404 so the
   existence of a receipt is not disclosed.
6. An admin compares the receipt with the GCash app, then approves or rejects it.
   Approval sets `paymentStatus = paid` / `paidAt`; rejection returns the order to
   `awaiting_payment` and lets the customer upload a new receipt.
7. Every transition is appended to `payment_events` (from/to status, note, actor)
   and mirrored into the customer-visible order timeline. Fulfillment status is
   kept separate from payment status.

Orders are never fulfilled on the strength of a screenshot alone: verification
is an explicit admin action. The app never asks for a customer's GCash MPIN, OTP
or password.

## Fixes applied in this review

| Area | Finding | Fix |
| --- | --- | --- |
| Session/cart signing | Falling back to a hard-coded `AUTH_SECRET` would let anyone forge cookies | `src/lib/env.ts` requires a 32+ character secret in production and fails closed; development only warns and uses a labelled fallback |
| Login | No brute-force protection; user enumeration through timing | Per-IP (20/10 min) and per-email (5/15 min) limits; missing accounts are compared against a real bcrypt hash so lookup time is similar |
| Registration, reviews, contact, newsletter, checkout, receipts, password change | Form spam / flooding | In-process rate limits (`src/lib/rate-limit.ts`) on every write path |
| File uploads | Trusted client `File.type` and original name | Magic-byte sniffing (`src/lib/upload.ts`), generated names, server-chosen MIME/extension, size cap; receipt bytes stored in the database |
| File deletion | A crafted database value could unlink outside `public/uploads` | Deletion is restricted to `/uploads/products/…` and a resolved path that stays inside that directory |
| Redirects | Open-redirect risk from `next`/`return_to` fields | Same-origin relative paths only; rejects `//`, `://`, `..`, backslashes and control characters |
| Checkout | Raw Prisma errors could be shown to customers | Validation errors use a dedicated `CheckoutError`; unexpected errors are logged server-side and return a generic message |
| Order notes | UI allowed 500 characters but the column was 255 | Column is now `VarChar(500)` and every write is sliced to 500 |
| Passwords | bcrypt silently truncates after 72 bytes | Registration and password change reject inputs over 72 characters |
| Cart quantity | Non-numeric/oversized quantities could enter the signed cookie | Quantities are floored, clamped to 1–99, and re-checked against stock |
| HTTP headers | No CSP, HSTS or framing policy | `next.config.ts` adds CSP, HSTS (production), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP and disables DNS prefetch |
| Receipt viewer | Cache or MIME sniffing could leak or misinterpret a receipt | `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, inline `Content-Disposition` with a sanitised filename |
| Payment references | Reusing one GCash reference across orders | `payment_reference` is unique; uploads check for a clash before saving |

## Verification performed

- `npm run typecheck` and `npm run build` succeed.
- Header check confirms CSP/HSTS/nosniff on responses.
- GCash checkout, receipt upload, admin approve/reject and the "already paid"
  guard were exercised end to end, including a non-image upload and a duplicate
  reference.
- `/proof/[id]` returns 401 when signed out and 404 for a different customer.

## Residual risks and recommendations

These are **not** fixed by code in this repository and should be tracked:

1. **Rotate the Postgres credential and `AUTH_SECRET`.** Credentials pasted into
   chat should be treated as compromised. Generate a new database password and a
   new 32+ character `AUTH_SECRET`; changing `AUTH_SECRET` logs everyone out.
2. **Rate limits are per process.** They stop casual abuse on one instance, but
   serverless/multi-instance deployments need a shared store (Upstash Redis,
   Vercel KV or a Postgres table). Add one before high-traffic launches.
3. **No email verification, password reset or 2FA.** Add a verified email flow
   and TOTP or passkeys for admin accounts. Admin accounts are the highest-value
   target.
4. **Manual payment verification is human.** A convincing fake screenshot can
   pass a careless review. Always confirm the reference and amount in the GCash
   app. Consider requiring the sender's name/number on the receipt and matching
   it to the order.
5. **CSP still allows inline scripts.** Next.js injects inline bootstrap scripts;
   moving to a nonce-based CSP would remove `'unsafe-inline'` from `script-src`.
6. **Receipts contain personal data.** They live in Postgres indefinitely. Add a
   retention policy (for example, delete proof images 90 days after delivery) and
   restrict database access.
7. **No CSRF tokens on server actions.** Next.js server actions require a
   same-origin POST and the session cookie is `SameSite=Lax`; this is reasonable
   today, but review again if actions are ever exposed cross-site.
8. **No third-party penetration test.** Treat this review as a baseline, not a
   certification.

## Reporting a problem

If you find a vulnerability, contact the studio directly rather than posting it
publicly. Include the URL, steps to reproduce and the impact.
