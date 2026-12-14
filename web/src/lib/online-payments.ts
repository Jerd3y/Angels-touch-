/**
 * Order-side helpers for PayMongo online payments.
 * One place that starts a checkout, marks an order paid, and reads back
 * the state from the provider when a webhook has not arrived yet.
 */

import { headers } from 'next/headers';
import { prisma } from './prisma';
import {
  PaymongoError,
  createCheckoutSession,
  paidPaymentOf,
  retrieveCheckoutSession,
  sessionIsPaid,
} from './paymongo';

export async function siteOrigin(): Promise<string> {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const list = await headers();
  const host = list.get('x-forwarded-host') ?? list.get('host') ?? 'localhost:3000';
  const proto = list.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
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
  if (order.paymentStatus === 'paid') {
    return { ok: false, message: 'This order is already paid.' };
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
    const session = await createCheckoutSession({
      orderNumber: order.orderNumber,
      items,
      description: `Angel's Touch order ${order.orderNumber}`,
      successUrl: `${origin}/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&paid=1`,
      cancelUrl: `${origin}/order-confirmation?order=${encodeURIComponent(order.orderNumber)}&payment=cancelled`,
      customer: { name: order.fullName, email: order.email, phone: order.phone },
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentProvider: 'paymongo',
        paymentSessionId: session.id,
        paymentStatus: 'awaiting_payment',
      },
    });

    return { ok: true, url: session.url };
  } catch (error) {
    const message =
      error instanceof PaymongoError ? error.message : 'Online payment could not be started. Please try again.';
    console.error('[paymongo] Could not start checkout', order.orderNumber, error);
    return { ok: false, message };
  }
}

/** Mark an online order as paid. Safe to call twice; the second call does nothing. */
export async function markOrderPaid(
  orderId: number,
  paymentId: string | null,
  sessionId: string | null,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, paymentStatus: true, status: true },
    });
    if (!current) return false;
    if (current.paymentStatus === 'paid') return false;

    await tx.order.update({
      where: { id: current.id },
      data: {
        paymentStatus: 'paid',
        paidAt: new Date(),
        ...(sessionId ? { paymentSessionId: sessionId } : {}),
        ...(paymentId ? { paymentReference: `PM-${paymentId}`.slice(0, 40) } : {}),
      },
    });

    await tx.paymentEvent.create({
      data: {
        orderId: current.id,
        fromStatus: current.paymentStatus,
        toStatus: 'paid',
        note: paymentId ? `Online payment confirmed (${paymentId}).` : 'Online payment confirmed.',
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: current.id,
        status: current.status,
        note: 'Payment received online. The studio is preparing your order.',
      },
    });

    return true;
  });
}

/**
 * Ask PayMongo for the session state and mark the order paid if it is.
 * This is the fallback for a missing or delayed webhook.
 */
export async function syncOnlinePayment(order: {
  id: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentSessionId: string | null;
}): Promise<boolean> {
  if (order.paymentMethod !== 'online') return false;
  if (order.paymentStatus === 'paid') return false;
  if (!order.paymentSessionId) return false;

  try {
    const session = await retrieveCheckoutSession(order.paymentSessionId);
    if (!sessionIsPaid(session)) return false;
    const payment = paidPaymentOf(session);
    return await markOrderPaid(order.id, payment?.id ?? null, order.paymentSessionId);
  } catch (error) {
    console.error('[paymongo] Could not sync the payment state', order.id, error);
    return false;
  }
}

/** Payload from a `checkout_session.payment.paid` webhook. */
export async function handleCheckoutSessionPaid(payload: unknown): Promise<void> {
  const session = payload as
    | {
        id?: string;
        attributes?: {
          reference_number?: string | null;
          payments?: { id?: string; attributes?: { status?: string; amount?: number } }[];
        };
      }
    | null;

  const sessionId = String(session?.id ?? '');
  const reference = String(session?.attributes?.reference_number ?? '');
  if (!sessionId && !reference) return;

  const order = await prisma.order.findFirst({
    where: {
      OR: [
        ...(sessionId ? [{ paymentSessionId: sessionId }] : []),
        ...(reference ? [{ orderNumber: reference }] : []),
      ],
    },
  });

  if (!order || order.paymentMethod !== 'online') return;
  if (order.paymentStatus === 'paid') return;

  const payments = Array.isArray(session?.attributes?.payments) ? session!.attributes!.payments! : [];
  const paid = payments.find((payment) => payment?.attributes?.status === 'paid');

  const amount = Number(paid?.attributes?.amount ?? 0);
  if (amount > 0 && amount !== toCentavos(order.total)) {
    console.error('[paymongo] Webhook amount does not match the order', order.orderNumber, amount);
    return;
  }

  await markOrderPaid(order.id, paid?.id ? String(paid.id) : null, sessionId || order.paymentSessionId);
}
