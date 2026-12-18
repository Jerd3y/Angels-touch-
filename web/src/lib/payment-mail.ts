import { prisma } from './prisma';
import { money } from './format';
import { PAYMENT_METHOD_LABELS } from './payments';
import type { Order } from '@prisma/client';

type Receipt = Pick<Order, 'orderNumber' | 'total' | 'paymentMethod' | 'email'>;
const address = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export function emailReady() {
  return !!process.env.RESEND_API_KEY?.trim() && address.test(process.env.RECEIPT_FROM_EMAIL ?? '') &&
    process.env.VERCEL_ENV === 'production';
}

function message(order: Receipt, admin = false) {
  const subject = "Angel's Touch • Payment received • " + order.orderNumber;
  const text = [
    admin ? 'A payment was confirmed.' : 'Thank you for shopping with Angel’s Touch. We received your payment.',
    '', 'Order ' + order.orderNumber, 'Paid ' + money(order.total),
    'Method • ' + PAYMENT_METHOD_LABELS[order.paymentMethod], '',
    admin ? 'Open the order in your shop dashboard.' : 'Keep this confirmation for your records. We will never ask for your PIN or one-time code by email.',
  ].join('\n');
  return { subject, text };
}

export function receiptDraft(order: Receipt) {
  if (!address.test(order.email)) return null;
  const { subject, text } = message(order);
  return 'mailto:' + encodeURIComponent(order.email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
}

export const sentNote = 'Customer receipt accepted by email service.';
export const ownerNote = 'Shop payment alert accepted by email service.';
export async function notifyPayment(orderNumber: string) {
  if (!emailReady()) return;
  try {
    const order = await prisma.order.findUnique({ where: { orderNumber } });
    if (!order || order.paymentStatus !== 'paid' || !order.paidAt) return;
    // Hosted checkout issues its own customer receipt. Never send a duplicate.
    const recipients = [
      { admin: false, to: order.paymentMethod === 'online' ? '' : order.email, note: sentNote },
      { admin: true, to: process.env.PAYMENT_ALERT_EMAIL?.trim() ?? '', note: ownerNote },
    ];
    await Promise.allSettled(recipients.map(async ({admin, to, note}) => {
      if (!address.test(to)) return;
      const sent = await prisma.paymentEvent.findFirst({
        where: { orderId: order.id, actorId: null, note, toStatus: 'paid' },
      });
      if (sent) return;
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: 'Bearer ' + process.env.RESEND_API_KEY!.trim(),
          'Content-Type': 'application/json',
          'Idempotency-Key': 'payment/' + order.id + '/' + (admin ? 'shop' : 'customer'),
        },
        body: JSON.stringify({ from: "Angel's Touch <" + process.env.RECEIPT_FROM_EMAIL + '>', to: [to], ...message(order, admin) }),
      });
      if (!response.ok) throw new Error('Email not accepted');
      await prisma.paymentEvent.create({ data: { orderId: order.id, note, toStatus: 'paid' } });
    })).then(results => {
      if (results.some(r => r.status === 'rejected')) console.warn('[receipt] Check email delivery for order', order.id);
    });
  } catch {
    console.warn('[receipt] Notification unavailable');
  }
}
