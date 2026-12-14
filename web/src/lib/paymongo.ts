/**
 * PayMongo client — hosted Checkout Sessions.
 *
 * The customer is sent to PayMongo's own page, where they can pay with
 * GCash, Maya, a card or QR Ph. No card data ever touches this server.
 * PayMongo sends a `checkout_session.payment.paid` webhook once the money
 * arrives; the webhook signature is checked with the endpoint secret.
 *
 * Docs: https://docs.paymongo.com/reference/create-a-checkout
 */

import { createHmac, timingSafeEqual } from 'crypto';

const API_BASE = 'https://api.paymongo.com';

/** Payment channels offered on the hosted checkout page. */
export const PAYMONGO_METHODS = ['gcash', 'paymaya', 'card', 'qrph'] as const;

export type PaymongoMode = 'test' | 'live';
export type PaymongoStatus = { configured: boolean; mode: PaymongoMode };

export class PaymongoError extends Error {}

function secretKey(): string {
  return (process.env.PAYMONGO_SECRET_KEY ?? '').trim();
}

export function paymongoStatus(): PaymongoStatus {
  const key = secretKey();
  if (!key) return { configured: false, mode: 'test' };
  return { configured: true, mode: key.startsWith('sk_live_') ? 'live' : 'test' };
}

function authHeader(key: string): string {
  return `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
}

export type CheckoutLineItem = {
  name: string;
  /** Amount in centavos (₱1.00 = 100). */
  amount: number;
  quantity: number;
  description?: string;
};

export type CreateCheckoutInput = {
  orderNumber: string;
  items: CheckoutLineItem[];
  successUrl: string;
  cancelUrl: string;
  description: string;
  customer: { name: string; email: string; phone: string };
};

export async function createCheckoutSession(
  input: CreateCheckoutInput,
): Promise<{ id: string; url: string }> {
  const key = secretKey();
  if (!key) throw new PaymongoError('Online payments are not configured.');

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/v1/checkout_sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader(key),
      },
      body: JSON.stringify({
        data: {
          attributes: {
            line_items: input.items.map((item) => ({
              name: item.name,
              amount: item.amount,
              currency: 'PHP',
              quantity: item.quantity,
              ...(item.description ? { description: item.description } : {}),
            })),
            payment_method_types: [...PAYMONGO_METHODS],
            description: input.description,
            reference_number: input.orderNumber,
            send_email_receipt: true,
            show_description: true,
            success_url: input.successUrl,
            cancel_url: input.cancelUrl,
            metadata: { order_number: input.orderNumber },
            billing: {
              name: input.customer.name,
              email: input.customer.email,
              phone: input.customer.phone,
            },
          },
        },
      }),
      cache: 'no-store',
    });
  } catch (error) {
    console.error('[paymongo] Checkout session request failed', error);
    throw new PaymongoError('We could not reach the payment provider. Please try again.');
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        data?: { id?: string; attributes?: { checkout_url?: string } };
        errors?: { detail?: string }[];
      }
    | null;

  if (!response.ok) {
    const detail = payload?.errors?.[0]?.detail ?? `HTTP ${response.status}`;
    console.error('[paymongo] Checkout session rejected', detail);
    throw new PaymongoError('The payment provider rejected this checkout. Please try again.');
  }

  const id = String(payload?.data?.id ?? '');
  const url = String(payload?.data?.attributes?.checkout_url ?? '');
  if (!id || !url) throw new PaymongoError('The payment provider did not return a checkout link.');

  return { id, url };
}

export type PaymongoPayment = { id: string; status: string; amount: number };
export type PaymongoSession = { id: string; referenceNumber: string | null; payments: PaymongoPayment[] };

type SessionPayload = {
  id?: string;
  attributes?: {
    reference_number?: string | null;
    payments?: { id?: string; attributes?: { status?: string; amount?: number } }[];
  };
};

function readSession(payload: SessionPayload | null | undefined): PaymongoSession | null {
  if (!payload?.id) return null;
  const payments = Array.isArray(payload.attributes?.payments) ? payload.attributes!.payments! : [];
  return {
    id: String(payload.id),
    referenceNumber: payload.attributes?.reference_number ?? null,
    payments: payments
      .filter((payment) => payment?.id)
      .map((payment) => ({
        id: String(payment.id),
        status: String(payment.attributes?.status ?? ''),
        amount: Number(payment.attributes?.amount ?? 0),
      })),
  };
}

export async function retrieveCheckoutSession(id: string): Promise<PaymongoSession> {
  const key = secretKey();
  if (!key) throw new PaymongoError('Online payments are not configured.');

  const response = await fetch(`${API_BASE}/v1/checkout_sessions/${encodeURIComponent(id)}`, {
    headers: { Authorization: authHeader(key) },
    cache: 'no-store',
  });
  const payload = (await response.json().catch(() => null)) as { data?: SessionPayload } | null;

  if (!response.ok) {
    throw new PaymongoError(`Could not read the payment session (HTTP ${response.status}).`);
  }
  const session = readSession(payload?.data);
  if (!session) throw new PaymongoError('The payment session response was empty.');
  return session;
}

export function sessionIsPaid(session: PaymongoSession): boolean {
  return session.payments.some((payment) => payment.status === 'paid');
}

export function paidPaymentOf(session: PaymongoSession): PaymongoPayment | null {
  return session.payments.find((payment) => payment.status === 'paid') ?? null;
}

/**
 * Verify the `Paymongo-Signature` header.
 * Signed string is `${timestamp}.${rawBody}`, HMAC-SHA256 hex.
 * `te` is the test-mode signature, `li` the live-mode one.
 */
export function verifyPaymongoSignature(
  rawBody: string,
  header: string | null,
  secret: string,
): boolean {
  if (!rawBody || !header || !secret) return false;

  const parts = new Map<string, string>();
  for (const piece of header.split(',')) {
    const index = piece.indexOf('=');
    if (index === -1) continue;
    parts.set(piece.slice(0, index).trim(), piece.slice(index + 1).trim());
  }

  const timestamp = parts.get('t');
  if (!timestamp) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');

  for (const name of ['te', 'li']) {
    const signature = parts.get(name);
    if (!signature) continue;
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }
  return false;
}
