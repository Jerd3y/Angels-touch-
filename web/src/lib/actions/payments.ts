'use server';

import { notifyPayment } from '../payment-mail';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '../prisma';
import { getCurrentUser, requireAdmin } from '../session';
import { hitRateLimit, requestIp, tooManyAttempts } from '../rate-limit';
import {
  PAYMENT_PROOF_MAX_BYTES,
  gcashDetails,
  isValidGcashReference,
  normalizeGcashReference,
} from '../payments';
import { safeFileName, sniffImage } from '../upload';

export type PaymentProofState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

class PaymentError extends Error {}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

// ---------------------------------------------------------------------------
//  Customer: submit a GCash receipt
// ---------------------------------------------------------------------------

export async function submitPaymentProofAction(
  _prev: PaymentProofState,
  formData: FormData,
): Promise<PaymentProofState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account/orders');

  const ip = await requestIp();
  const limit = hitRateLimit(`payment-proof:${user.id}:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) return { error: tooManyAttempts(limit.retryAfter) };

  const orderNumber = text(formData, 'order_number');
  const reference = normalizeGcashReference(text(formData, 'gcash_reference'));
  const receipt = formData.get('receipt');

  if (!orderNumber) return { error: 'That order could not be found.' };

  const order = await prisma.order.findFirst({
    where: { orderNumber, userId: user.id },
    select: {
      id: true,
      orderNumber: true,
      total: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      paymentReference: true,
    },
  });

  if (!order) return { error: 'That order could not be found on your account.' };
  if (order.paymentMethod !== 'gcash') return { error: 'This order is not a GCash order.' };
  if (order.paymentStatus === 'paid') return { error: 'This order is already marked as paid. Thank you!' };
  if (order.paymentStatus === 'refunded') return { error: 'This order was refunded. Please contact the studio.' };
  if (order.status === 'cancelled') return { error: 'This order was cancelled, so payment is no longer needed.' };
  if (!gcashDetails().configured) return { error: 'GCash is not available right now. Please contact the studio.' };

  const fieldErrors: Record<string, string> = {};
  if (!isValidGcashReference(reference)) {
    fieldErrors.gcash_reference = 'Enter the reference number shown on your GCash receipt (digits only).';
  }

  if (!(receipt instanceof File) || receipt.size === 0) {
    fieldErrors.receipt = 'Attach a screenshot of your GCash receipt.';
  } else if (receipt.size > PAYMENT_PROOF_MAX_BYTES) {
    fieldErrors.receipt = 'The screenshot must be 5 MB or smaller.';
  }

  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const file = receipt as File;
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(buffer);
  if (!kind) {
    return { fieldErrors: { receipt: 'Upload a JPG, PNG, WebP or GIF screenshot of the receipt.' } };
  }

  // A GCash reference may only be claimed by one order.
  if (order.paymentReference !== reference) {
    const clash = await prisma.order.findFirst({
      where: { paymentReference: reference, NOT: { id: order.id } },
      select: { id: true },
    });
    if (clash) {
      return {
        fieldErrors: {
          gcash_reference: 'That reference number is already linked to another order. Check the receipt.',
        },
      };
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.order.findFirst({
        where: { id: order.id, userId: user.id },
        select: { id: true, status: true, paymentStatus: true },
      });
      if (!current) throw new PaymentError('That order could not be found.');
      if (current.paymentStatus === 'paid') throw new PaymentError('This order is already marked as paid.');
      if (current.status === 'cancelled') throw new PaymentError('This order was cancelled.');

      await tx.paymentProof.create({
        data: {
          orderId: current.id,
          uploadedBy: user.id,
          gcashReference: reference,
          amount: order.total,
          mimeType: kind.mime,
          fileName: safeFileName(file.name, `receipt.${kind.extension}`),
          sizeBytes: buffer.length,
          data: buffer,
        },
      });

      await tx.order.update({
        where: { id: current.id },
        data: {
          paymentReference: reference,
          paymentStatus: 'awaiting_verification',
        },
      });

      await tx.paymentEvent.create({
        data: {
          orderId: current.id,
          fromStatus: current.paymentStatus,
          toStatus: 'awaiting_verification',
          note: `Receipt uploaded (ref ${reference}).`,
          actorId: user.id,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: current.id,
          status: current.status,
          note: 'GCash receipt uploaded — the studio will verify it shortly.',
        },
      });
    });
  } catch (error) {
    if (error instanceof PaymentError) return { error: error.message };
    console.error('[payment] Receipt upload failed', error);
    return { error: 'We could not save that receipt. Please try again in a moment.' };
  }

  const back = `/account/orders/${encodeURIComponent(order.orderNumber)}`;
  revalidatePath(back);
  revalidatePath('/account/orders');
  revalidatePath('/admin/orders');
  revalidatePath(`/admin/orders/${order.orderNumber}`);
  redirect(`${back}?payment=submitted#payment`);
}

// ---------------------------------------------------------------------------
//  Admin: verify, reject or refund a payment
// ---------------------------------------------------------------------------

type Decision = 'approve' | 'reject' | 'refund';

export async function reviewPaymentAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const orderNumber = text(formData, 'order_number');
  const decision = text(formData, 'decision') as Decision;
  const note = text(formData, 'note').slice(0, 400);
  const back = `/admin/orders/${encodeURIComponent(orderNumber)}`;

  if (!orderNumber) redirect('/admin/orders');
  if (!['approve', 'reject', 'refund'].includes(decision)) redirect(`${back}?payment=unknown`);

  let result = 'unknown';

  try {
    result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: number;
          status: string;
          payment_method: string;
          payment_status: string;
          payment_reference: string | null;
        }>
      >`
        SELECT id, status, payment_method, payment_status, payment_reference
        FROM orders WHERE order_number = ${orderNumber} FOR UPDATE
      `;

      if (!rows.length) return 'missing';
      const order = rows[0];

      if (decision === 'refund') {
        if (order.payment_status !== 'paid') return 'not-paid';
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'refunded' } });
        await tx.paymentEvent.create({
          data: {
            orderId: order.id,
            fromStatus: order.payment_status,
            toStatus: 'refunded',
            note: note || 'Refund recorded by the studio.',
            actorId: admin.id,
          },
        });
        await tx.orderStatusHistory.create({
          data: { orderId: order.id, status: order.status, note: note || 'Payment refunded to the customer.' },
        });
        return 'refunded';
      }

      if (decision === 'reject') {
        if (order.payment_method !== 'gcash') return 'not-gcash';
        if (order.payment_status === 'paid') return 'already-paid';
        if (order.payment_status !== 'awaiting_verification') return 'nothing-to-reject';

        const latest = await tx.paymentProof.findFirst({
          where: { orderId: order.id, decision: 'pending' },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });

        if (latest) {
          await tx.paymentProof.update({
            where: { id: latest.id },
            data: {
              decision: 'rejected',
              reviewedBy: admin.id,
              reviewedAt: new Date(),
              reviewNote: note || 'Receipt could not be verified.',
            },
          });
        }

        await tx.order.update({
          where: { id: order.id },
          data: { paymentStatus: 'awaiting_payment', paymentReference: null },
        });
        await tx.paymentEvent.create({
          data: {
            orderId: order.id,
            fromStatus: order.payment_status,
            toStatus: 'awaiting_payment',
            note: note || 'Receipt rejected. The customer can upload a new one.',
            actorId: admin.id,
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: order.status,
            note: 'GCash receipt could not be verified. Please upload a clearer screenshot.',
          },
        });
        return 'rejected';
      }

      // Hosted payments can only be verified through PayMongo.
      if (order.payment_method === 'online' || order.status === 'cancelled') return 'error';
      // approve
      if (order.payment_status === 'paid') return 'already-paid';
      if (order.payment_status === 'refunded') return 'refunded';

      const latest = await tx.paymentProof.findFirst({
        where: { orderId: order.id, decision: 'pending' },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      // GCash paid without a receipt needs a written reason for the audit trail.
      if (order.payment_method === 'gcash' && !latest && !note) return 'note-required';

      if (latest) {
        await tx.paymentProof.update({
          where: { id: latest.id },
          data: {
            decision: 'approved',
            reviewedBy: admin.id,
            reviewedAt: new Date(),
            reviewNote: note || null,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'paid', paidAt: new Date() },
      });

      await tx.paymentEvent.create({
        data: {
          orderId: order.id,
          fromStatus: order.payment_status,
          toStatus: 'paid',
          note:
            note ||
            (order.payment_method === 'cod'
              ? 'Cash collected on delivery.'
              : `GCash payment verified${order.payment_reference ? ` (ref ${order.payment_reference})` : ''}.`),
          actorId: admin.id,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: order.status,
          note:
            order.payment_method === 'cod'
              ? 'Cash collected by the rider.'
              : `GCash payment verified${order.payment_reference ? ` (ref ${order.payment_reference})` : ''}.`,
        },
      });

      return 'approved';
    });
  } catch (error) {
    console.error('[payment] Review failed', error);
    redirect(`${back}?payment=error`);
  }

  if (result === 'approved') await notifyPayment(orderNumber);
  revalidatePath('/admin/orders');
  revalidatePath(back);
  revalidatePath('/admin');
  revalidatePath('/account/orders');
  redirect(`${back}?payment=${result}`);
}

export async function retryReceiptAction(form: FormData) {
  const admin = await requireAdmin();
  const number = text(form, 'order_number');
  if (!number || !hitRateLimit('receipt:' + admin.id, 6, 60000).allowed) return;
  await notifyPayment(number);
  revalidatePath('/admin/orders/' + encodeURIComponent(number));
}
