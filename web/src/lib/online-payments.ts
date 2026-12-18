/**
 * Order-side helpers for PayMongo online payments.
 * One place that starts a checkout, marks an order paid, and reads back
 * the state from the provider when a webhook has not arrived yet.
 */

import { notifyPayment } from './payment-mail';
import { prisma } from './prisma';
import {
  PaymongoError,
  createCheckoutSession,
  paidPaymentOf,
  retrieveCheckoutSession,
  paymongoStatus, validCheckoutUrl, type PaymongoSession,
} from './paymongo';

export async function siteOrigin(): Promise<string> {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured && /^https:\/\//.test(configured)) return new URL(configured).origin;

  return process.env.VERCEL_ENV === 'production' ? 'https://angels-touch-kappa.vercel.app'
    : process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'http://localhost:3000';
}

function toCentavos(amount: number | string | { toString(): string }): number {
  return Math.round(Number(amount.toString()) * 100);
}

export type StartPaymentResult =
  | { ok: true; url: string }
  | { ok: false; message: string };

/** Create a PayMongo Checkout Session for an order and remember its id. */
export async function startOnlinePayment(
  orderNumber: string,
  origin: string,
): Promise<StartPaymentResult> {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: { orderBy: { id: 'asc' } } },
  });

  if (!order) return { ok: false, message: 'That order could not be found.' };
  if (order.paymentMethod !== 'online') {
    return { ok: false, message: 'This order is not set up for online payment.' };
  }
  if (!paymongoStatus().configured || !['awaiting_payment', 'failed'].includes(order.paymentStatus)) {
    return { ok: false, message: 'This payment is closed.' };
  }
  if (order.status === 'cancelled') {
    return { ok: false, message: 'This order was cancelled, so payment is no longer needed.' };
  }
  if (!order.items.length) return { ok: false, message: 'This order has no items to pay for.' };

  const items = order.items.map((item) => ({
    name: item.variantLabel ? `${item.productName} (${item.variantLabel})` : item.productName,
    amount: toCentavos(item.unitPrice),
    quantity: item.quantity,
    description: item.categoryName ?? undefined,
  }));

  if (Number(order.deliveryFee) > 0) {
    items.push({ name: 'Delivery', amount: toCentavos(order.deliveryFee), quantity: 1, description: 'Metro Manila delivery' });
  }

  const lineTotal = items.reduce((sum, item) => sum + item.amount * item.quantity, 0);
  if (lineTotal !== toCentavos(order.total)) {
    console.error('[paymongo] Line items do not match the order total', order.orderNumber, lineTotal, toCentavos(order.total));
    return { ok: false, message: 'The order total could not be confirmed. Please contact the studio.' };
  }

  try {
    if (order.paymentSessionId) {
      const prior = await retrieveCheckoutSession(order.paymentSessionId);
      if (prior.id !== order.paymentSessionId || prior.referenceNumber !== orderNumber || paidPaymentOf(prior)) {
        return { ok: false, message: 'Please refresh your order status.' };
      }
      if (prior.status === 'active' && validCheckoutUrl(prior.url)) return { ok: true, url: prior.url };
      if (prior.status !== 'expired') return { ok: false, message: 'Check your payment with the studio.' };
    }
    const session = await createCheckoutSession({
      orderNumber: order.orderNumber,
      items,
      description: `Angel's Touch order ${order.orderNumber}`,
      successUrl: `${origin}/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&paid=1`,
      cancelUrl: `${origin}/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&payment=cancelled`,
      customer: { name: order.fullName, email: order.email, phone: order.phone },
    });

    const saved = await prisma.order.updateMany({
      where: { id: order.id, paymentStatus: order.paymentStatus, paymentSessionId: order.paymentSessionId, status: { not: 'cancelled' } },
      data: {
        paymentProvider: 'paymongo',
        paymentSessionId: session.id,
        paymentStatus: 'awaiting_payment',
      },
    });

    if (!saved.count) return { ok: false, message: 'Please refresh your order.' };
    return { ok: true, url: session.url };
  } catch (error) {
    const message =
      error instanceof PaymongoError ? error.message : 'Online payment could not be started. Please try again.';
    console.error('[paymongo] Could not start checkout', order.orderNumber, error);
    return { ok: false, message };
  }
}

/** Both callbacks and browser returns use a fresh, authenticated provider lookup. */
async function settle(orderId: number, session: PaymongoSession) {
  const payment = paidPaymentOf(session);
  if (!payment?.id || payment.currency !== 'PHP' || !Number.isSafeInteger(payment.amount) || payment.amount <= 0 ||
      (session.live !== undefined && session.live !== (paymongoStatus().mode === 'live'))) return false;

  const number = await prisma.$transaction(async tx => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order || order.paymentProvider !== 'paymongo' || order.paymentMethod !== 'online' ||
        order.paymentSessionId !== session.id || order.orderNumber !== session.referenceNumber ||
        payment.amount !== toCentavos(order.total) || order.status === 'cancelled' ||
        !['awaiting_payment', 'failed'].includes(order.paymentStatus)) return null;
    const result = await tx.order.updateMany({
      where: { id: orderId, paymentSessionId: session.id, paymentStatus: order.paymentStatus,
        status: { not: 'cancelled' }, total: order.total },
      data: { paymentStatus: 'paid', paidAt: new Date(), paymentReference: 'PM-' + payment.id },
    });
    if (!result.count) return null;
    await tx.paymentEvent.create({ data: { orderId, fromStatus: order.paymentStatus,
      toStatus: 'paid', note: 'Payment verified with PayMongo.' } });
    await tx.orderStatusHistory.create({ data: { orderId, status: order.status, note: 'Online payment received.' } });
    return order.orderNumber;
  });
  if (number) await notifyPayment(number);
  return Boolean(number);
}

export async function syncOnlinePayment(order: {
  id: number; paymentMethod: string; paymentStatus: string; paymentSessionId: string | null;
}): Promise<boolean> {
  if (!paymongoStatus().configured || order.paymentMethod !== 'online' ||
      !['awaiting_payment', 'failed'].includes(order.paymentStatus) || !order.paymentSessionId) return false;
  try {
    return await settle(order.id, await retrieveCheckoutSession(order.paymentSessionId));
  } catch {
    console.error('[paymongo] Could not verify payment', order.id);
    return false;
  }
}

export async function handleCheckoutSessionPaid(payload: unknown) {
  const id = (payload as { id?: unknown } | null)?.id;
  if (typeof id !== 'string' || !id.startsWith('cs_')) throw new Error('Missing session');
  const order = await prisma.order.findUnique({ where: { paymentSessionId: id } });
  if (!order || order.paymentMethod !== 'online') return;
  if (order.paymentStatus === 'paid') {
    await notifyPayment(order.orderNumber);
    return;
  }
  if (order.paymentStatus === 'refunded') return;
  if (!await settle(order.id, await retrieveCheckoutSession(id))) {
    const current = await prisma.order.findUnique({ where: { id: order.id } });
    if (current?.paymentStatus !== 'paid') throw new Error('Payment requires verification');
  }
}
