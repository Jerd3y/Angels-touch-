import type { PaymentMethod, PaymentStatus } from '@prisma/client';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'Cash on Delivery',
  gcash: 'GCash',
  online: 'Online payment',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Unpaid',
  awaiting_payment: 'Awaiting payment',
  awaiting_verification: 'Verifying payment',
  paid: 'Paid',
  failed: 'Payment failed',
  refunded: 'Refunded',
};

export const PAYMENT_PROOF_MAX_BYTES = 5 * 1024 * 1024;

/** Reference numbers on GCash receipts are numeric; lengths vary by channel. */
export const GCASH_REFERENCE_MIN = 6;
export const GCASH_REFERENCE_MAX = 24;

export type GcashDetails =
  | { configured: false }
  | { configured: true; name: string; number: string; qrImage: string | null };

export function gcashDetails(): GcashDetails {
  const name = (process.env.GCASH_ACCOUNT_NAME ?? '').trim();
  const number = (process.env.GCASH_ACCOUNT_NUMBER ?? '').trim();
  const qrImage = (process.env.GCASH_QR_IMAGE ?? '').trim();

  if (!name || !number) return { configured: false };

  return {
    configured: true,
    name,
    number,
    qrImage: qrImage.startsWith('/') || /^https:\/\//i.test(qrImage) ? qrImage : null,
  };
}

export function normalizeGcashReference(value: string): string {
  return value.replace(/[\s-]+/g, '');
}

export function isValidGcashReference(value: string): boolean {
  return new RegExp(`^\\d{${GCASH_REFERENCE_MIN},${GCASH_REFERENCE_MAX}}$`).test(value);
}

export function isPaymentStatus(value: string): value is PaymentStatus {
  return Object.prototype.hasOwnProperty.call(PAYMENT_STATUS_LABELS, value);
}
