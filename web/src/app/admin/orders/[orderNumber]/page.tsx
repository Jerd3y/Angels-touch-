import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArrowLeft, BadgeCheck, ImageOff, Mail, Phone, ReceiptText, ShieldAlert } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { prisma } from '@/lib/prisma';
import {
  formatDate,
  money,
  orderStatusBadge,
  paymentLabel,
  paymentStatusBadge,
  paymentStatusLabel,
  productImageUrl,
} from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/constants';
import { addOrderNoteAction, updateOrderStatusAction } from '@/lib/actions/admin';
import { emailReady, sentNote, ownerNote, receiptDraft } from '@/lib/payment-mail';
import { requireAdmin } from '@/lib/session';
import { reviewPaymentAction, retryReceiptAction } from '@/lib/actions/payments';

export const metadata: Metadata = { title: 'Order details · Admin' };

export default async function AdminOrderDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ saved?: string; notice?: string; payment?: string }>;
}) {
  await requireAdmin();
  const { orderNumber } = await params;
  const { saved, notice, payment } = await searchParams;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: { orderBy: { id: 'asc' } },
      history: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      // Receipt summaries only. Loading the Bytes column here copied up to
      // 6 × 5 MB of screenshots into the page response.
      paymentProofs: {
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          gcashReference: true,
          amount: true,
          mimeType: true,
          fileName: true,
          sizeBytes: true,
          decision: true,
          reviewedAt: true,
          reviewNote: true,
          createdAt: true,
        },
      },
      paymentEvents: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 8 },
      user: { select: { email: true, createdAt: true } },
    },
    relationLoadStrategy: 'join',
  });

  if (!order) redirect('/admin/orders?notice=missing');

  const draft = receiptDraft(order);
  const notices = order.paymentStatus === 'paid' ? await prisma.paymentEvent.findMany({
    where: { orderId: order.id, actorId: null, note: { in: [sentNote, ownerNote] } }, select: { note: true },
  }) : [];
  const mailed = notices.some(n => n.note === sentNote);
  const alertPending = !!process.env.PAYMENT_ALERT_EMAIL && !notices.some(n => n.note === ownerNote);
  const paymentFlash =
    payment === 'approved'
      ? { tone: 'success' as const, message: 'Payment marked as paid and logged in the audit trail.' }
      : payment === 'rejected'
        ? { tone: 'info' as const, message: 'Receipt rejected. The customer can upload a new one.' }
        : payment === 'refunded'
          ? { tone: 'success' as const, message: 'Refund recorded.' }
          : payment === 'already-paid'
            ? { tone: 'info' as const, message: 'This payment is already marked as paid.' }
            : payment === 'nothing-to-reject'
              ? { tone: 'error' as const, message: 'There is no submitted receipt to reject.' }
              : payment === 'not-paid'
                ? { tone: 'error' as const, message: 'Only a paid order can be refunded.' }
                : payment === 'not-gcash'
                  ? { tone: 'error' as const, message: 'Only GCash payments can be rejected.' }
                  : payment === 'note-required'
                    ? {
                        tone: 'error' as const,
                        message: 'Add a short note explaining how you verified the payment in the GCash app.',
                      }
                    : payment === 'missing'
                      ? { tone: 'error' as const, message: 'That order no longer exists.' }
                      : payment === 'error' || payment === 'unknown'
                        ? { tone: 'error' as const, message: 'The payment update could not be saved. Please try again.' }
                        : null;

  const flash =
    notice === 'unknown'
      ? { tone: 'error' as const, message: 'Unknown order status. Please try again.' }
      : notice === 'note-empty'
        ? { tone: 'error' as const, message: 'The note cannot be empty.' }
        : saved === 'missing'
          ? { tone: 'error' as const, message: 'That order no longer exists.' }
          : saved === 'unchanged'
            ? { tone: 'info' as const, message: 'The order is already marked as that status.' }
            : saved === 'saved'
              ? { tone: 'success' as const, message: `Order ${order.orderNumber} updated. The customer sees the new step right away.` }
              : saved === 'note'
                ? { tone: 'success' as const, message: 'Note added to the order timeline.' }
                : null;

  const latestProof = order.paymentProofs[0] ?? null;

  return (
    <>
      <AdminPageHeader title={`Order ${order.orderNumber}`} subtitle="Confirm, prepare, and hand over." action={null} />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {paymentFlash ? <AdminFlash tone={paymentFlash.tone}>{paymentFlash.message}</AdminFlash> : null}
        {flash ? <AdminFlash tone={flash.tone}>{flash.message}</AdminFlash> : null}

        <Link
          href="/admin/orders"
          className={`text-[11px] uppercase tracking-[0.18em] text-coffee hover:underline inline-flex items-center gap-2 ${
            flash ? 'mt-5' : ''
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All orders
        </Link>

        <div className="grid xl:grid-cols-12 gap-6 mt-6 items-start">
          <div className="xl:col-span-7 space-y-6">
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 px-6 py-5 border-b border-beige/70">
                <h2 className="font-display text-lg">Items</h2>
                <span className={`badge ${orderStatusBadge(order.status)} ml-auto`}>
                  {ORDER_STATUSES[order.status]}
                </span>
              </div>

              <ul className="divide-y divide-beige/50">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-4 px-6 py-4">
                    {item.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={productImageUrl(item.image)}
                        alt={item.productName}
                        className="w-16 h-16 rounded-xl border border-beige/70 bg-white object-contain p-1.5 shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <span className="w-16 h-16 rounded-xl bg-ivory grid place-items-center text-warmgray/30 shrink-0">
                        <ImageOff className="w-5 h-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{item.productName}</p>
                      <p className="text-xs text-warmgray/60">
                        {item.categoryName ?? ''}
                        {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                      </p>
                    </div>
                    <p className="text-xs text-warmgray/60 shrink-0">
                      {item.quantity} × {money(item.unitPrice)}
                    </p>
                    <p className="text-sm font-medium shrink-0 w-24 text-right">{money(item.subtotal)}</p>
                  </li>
                ))}
              </ul>

              <dl className="px-6 py-5 border-t border-beige/70 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-warmgray">Subtotal</dt>
                  <dd>{money(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-warmgray">Delivery</dt>
                  <dd>{Number(order.deliveryFee) > 0 ? money(order.deliveryFee) : 'Free'}</dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-beige/70 font-display text-base">
                  <dt>Total to collect</dt>
                  <dd>{money(order.total)}</dd>
                </div>
              </dl>
            </div>

            <div className="card p-6">
              <h2 className="font-display text-lg">Timeline</h2>
              {!order.history.length ? (
                <p className="text-sm text-warmgray mt-4">No status entries yet.</p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {[...order.history].reverse().map((entry) => (
                    <li key={entry.id} className="flex gap-3.5">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-coffee shrink-0" />
                      <span className="text-xs">
                        <span className="font-medium text-navy">
                          {ORDER_STATUSES[entry.status as keyof typeof ORDER_STATUSES] ?? entry.status}
                        </span>
                        <span className="text-warmgray/60"> · {formatDate(entry.createdAt, true)}</span>
                        {entry.note ? <span className="block text-warmgray mt-1">{entry.note}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <form action={addOrderNoteAction} className="mt-6 flex flex-wrap gap-2">
                <input type="hidden" name="order_number" value={order.orderNumber} />
                <label className="sr-only" htmlFor="note">
                  Add a note
                </label>
                <input
                  id="note"
                  name="note"
                  className="input flex-1 min-w-[200px]"
                  placeholder="Add a note for the timeline"
                  maxLength={500}
                />
                <button type="submit" className="btn btn-outline btn-sm">
                  Add note
                </button>
              </form>
            </div>
          </div>

          <aside className="xl:col-span-5 space-y-6">
            <div className="card p-6">
              <h2 className="font-display text-lg">Update status</h2>
              <p className="text-xs text-warmgray/60 mt-2">
                The customer sees this step on their tracking page right away.
              </p>

              <form action={updateOrderStatusAction} className="mt-5 space-y-4">
                <input type="hidden" name="order_number" value={order.orderNumber} />
                <div className="field !mt-0">
                  <label className="label" htmlFor="status">
                    Status
                  </label>
                  <select id="status" name="status" className="select" defaultValue={order.status}>
                    {(Object.entries(ORDER_STATUSES) as [string, string][]).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="status_note">
                    Note <span className="text-warmgray/60 font-normal normal-case tracking-normal">(optional)</span>
                  </label>
                  <input
                    id="status_note"
                    name="note"
                    className="input"
                    maxLength={500}
                    placeholder="e.g. Confirmed by phone at 3pm"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-block btn-sm">
                  Save status
                </button>
              </form>

              {order.status !== 'cancelled' ? (
                <p className="hint mt-4">Cancelling puts the reserved units back into stock.</p>
              ) : null}
            </div>

            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg">Payment</h2>
                <span className={`badge ${paymentStatusBadge(order.paymentStatus)}`}>
                  {paymentStatusLabel(order.paymentStatus)}
                </span>
              </div>

              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-warmgray">Method</dt>
                  <dd>{paymentLabel(order.paymentMethod)}</dd>
                </div>
                {order.paymentMethod === 'gcash' ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-warmgray">GCash reference</dt>
                    <dd className="text-right font-medium break-all">{order.paymentReference ?? '—'}</dd>
                  </div>
                ) : null}
                {order.paymentMethod === 'online' ? (
                  <>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray">Provider</dt>
                      <dd className="text-right font-medium">PayMongo</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray">Payment reference</dt>
                      <dd className="text-right font-medium break-all">{order.paymentReference ?? '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray">Checkout session</dt>
                      <dd className="text-right text-xs break-all">{order.paymentSessionId ?? '—'}</dd>
                    </div>
                  </>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-warmgray">Amount</dt>
                  <dd className="font-medium">{money(order.total)}</dd>
                </div>
                {order.paidAt ? (
                  <div className="flex justify-between">
                    <dt className="text-warmgray">Paid at</dt>
                    <dd>{formatDate(order.paidAt, true)}</dd>
                  </div>
                ) : null}
              </dl>

              {order.paymentMethod === 'gcash' ? (
                <div className="mt-5 rounded-lg border border-beige/80 bg-ivory/60 p-4">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-coffee">Latest receipt</p>
                  {latestProof ? (
                    <>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className={`badge ${paymentStatusBadge(latestProof.decision === 'approved' ? 'paid' : latestProof.decision === 'rejected' ? 'failed' : 'awaiting_verification')}`}>
                          {latestProof.decision === 'approved'
                            ? 'Approved'
                            : latestProof.decision === 'rejected'
                              ? 'Rejected'
                              : 'Waiting review'}
                        </span>
                        <span className="text-warmgray/60">{formatDate(latestProof.createdAt, true)}</span>
                      </div>
                      <p className="mt-2 text-xs text-warmgray">
                        Ref <span className="font-medium text-navy">{latestProof.gcashReference}</span> ·{' '}
                        {latestProof.sizeBytes < 1024
                          ? `${latestProof.sizeBytes} B`
                          : `${(latestProof.sizeBytes / 1024).toFixed(0)} KB`}
                      </p>
                      <Link
                        href={`/proof/${latestProof.id}`}
                        target="_blank"
                        className="btn btn-outline btn-sm mt-3"
                      >
                        <ReceiptText className="w-3.5 h-3.5" /> View receipt
                      </Link>
                      {latestProof.reviewNote ? (
                        <p className="mt-2 text-xs text-warmgray">Review note: {latestProof.reviewNote}</p>
                      ) : null}
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-warmgray">
                      No receipt uploaded yet. The customer sees GCash instructions on their order page.
                    </p>
                  )}
                </div>
              ) : null}

              {order.paymentStatus === 'awaiting_verification' && latestProof ? (
                <div className="mt-5 space-y-4">
                  <form action={reviewPaymentAction} className="space-y-3">
                    <input type="hidden" name="order_number" value={order.orderNumber} />
                    <input type="hidden" name="decision" value="approve" />
                    <label className="label" htmlFor="approve_note">
                      Verification note <span className="font-normal normal-case tracking-normal text-warmgray/60">(optional)</span>
                    </label>
                    <input
                      id="approve_note"
                      name="note"
                      className="input"
                      maxLength={400}
                      placeholder="e.g. Matched in GCash app at 3:12pm"
                    />
                    <button type="submit" className="btn btn-primary btn-block btn-sm">
                      <BadgeCheck className="w-3.5 h-3.5" /> Verify &amp; mark paid
                    </button>
                  </form>

                  <form action={reviewPaymentAction} className="space-y-3 border-t border-beige/70 pt-4">
                    <input type="hidden" name="order_number" value={order.orderNumber} />
                    <input type="hidden" name="decision" value="reject" />
                    <label className="label" htmlFor="reject_note">
                      Rejection reason
                    </label>
                    <input
                      id="reject_note"
                      name="note"
                      className="input"
                      maxLength={400}
                      placeholder="e.g. Amount does not match the order"
                    />
                    <button type="submit" className="btn btn-ghost btn-block btn-sm !text-[#a24b41]">
                      <ShieldAlert className="w-3.5 h-3.5" /> Reject receipt
                    </button>
                  </form>
                </div>
              ) : order.paymentStatus === 'paid' ? (
                <form action={reviewPaymentAction} className="mt-5 space-y-3 border-t border-beige/70 pt-4">
                  <input type="hidden" name="order_number" value={order.orderNumber} />
                  <input type="hidden" name="decision" value="refund" />
                  <label className="label" htmlFor="refund_note">
                    Refund note <span className="font-normal normal-case tracking-normal text-warmgray/60">(optional)</span>
                  </label>
                  <input id="refund_note" name="note" className="input" maxLength={400} placeholder="e.g. Returned via GCash on 14 Dec" />
                  <button type="submit" className="btn btn-ghost btn-block btn-sm">Record refund</button>
                </form>
              ) : order.paymentMethod === 'online' ? (
                <p className="mt-5 border-t border-beige/70 pt-4 text-xs text-warmgray">
                  PayMongo confirms this payment automatically. If the customer says they paid, check the session in the
                  PayMongo dashboard before you change the order status.
                </p>
              ) : (
                <form action={reviewPaymentAction} className="mt-5 space-y-3 border-t border-beige/70 pt-4">
                  <input type="hidden" name="order_number" value={order.orderNumber} />
                  <input type="hidden" name="decision" value="approve" />
                  <label className="label" htmlFor="manual_note">
                    Note <span className="font-normal normal-case tracking-normal text-warmgray/60">(required for GCash without a receipt)</span>
                  </label>
                  <input
                    id="manual_note"
                    name="note"
                    className="input"
                    maxLength={400}
                    placeholder={
                      order.paymentMethod === 'cod'
                        ? 'e.g. Cash received by the rider'
                        : 'e.g. Verified in the GCash app'
                    }
                  />
                  <button type="submit" className="btn btn-primary btn-block btn-sm">
                    {order.paymentMethod === 'cod' ? 'Mark cash collected' : 'Mark as paid'}
                  </button>
                </form>
              )}

              {order.paymentStatus === 'paid' && (
                <div className="mt-5 rounded-2xl bg-sage-soft p-4 text-sm">
                  <h3 className="flex items-center gap-2 font-medium text-navy"><Mail size={16} /> Payment receipt</h3>
                  <p className="mt-2 break-all">{order.email}</p>
                  <p className="mt-1 text-warmgray">{order.paymentMethod === 'online' ? 'PayMongo handles the customer receipt.' :
                    mailed ? 'The email service accepted the receipt.' : emailReady() ? 'Receipt delivery is unconfirmed.' : 'Automatic email is off. Open a draft to send this receipt yourself.'}</p>
                  {emailReady() && (alertPending || (!mailed && order.paymentMethod !== 'online')) && (
                    <form action={retryReceiptAction}>
                      <input type="hidden" name="order_number" value={order.orderNumber} />
                      <button className="btn btn-outline btn-sm mt-3">Retry pending emails</button>
                    </form>
                  )}
                  {draft && <a className="btn btn-outline btn-sm mt-3" href={draft}>Open email draft</a>}
                </div>
              )}
              {order.paymentEvents.length ? (
                <div className="mt-5 border-t border-beige/70 pt-4">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-coffee">Audit trail</p>
                  <ul className="mt-3 space-y-2.5">
                    {order.paymentEvents.map((event) => (
                      <li key={event.id} className="text-[11px] text-warmgray">
                        <span className="font-medium text-navy">
                          {event.fromStatus ? `${paymentStatusLabel(event.fromStatus)} → ` : ''}
                          {paymentStatusLabel(event.toStatus)}
                        </span>
                        <span className="text-warmgray/60"> · {formatDate(event.createdAt, true)}</span>
                        {event.note ? <span className="block mt-0.5">{event.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="card p-6">
              <h2 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Customer</h2>
              <p className="text-sm font-medium mt-3">{order.fullName}</p>
              <p className="text-xs text-warmgray/60 mt-1">
                {order.email} · {order.phone}
              </p>
              {order.user ? (
                <p className="text-[11px] text-warmgray/60 mt-1">
                  Registered customer since {formatDate(order.user.createdAt)}
                </p>
              ) : (
                <p className="text-[11px] text-warmgray/60 mt-1">Guest order — no account attached</p>
              )}

              <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee mt-6">Delivery address</h3>
              <address className="not-italic text-sm text-warmgray mt-2 leading-relaxed">
                {order.deliveryAddress.split('\n').map((line, index) => (
                  <span key={index} className="block">
                    {line}
                  </span>
                ))}
              </address>

              {order.notes ? (
                <>
                  <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee mt-6">Customer note</h3>
                  <p className="text-sm text-warmgray mt-2 leading-relaxed">{order.notes}</p>
                </>
              ) : null}

              <div className="flex flex-wrap gap-2 mt-6 pt-6 border-t border-beige/70">
                <a href={`tel:${order.phone.replace(/[^0-9+]/g, '')}`} className="btn btn-outline btn-sm">
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
                <a
                  href={`mailto:${order.email}?subject=${encodeURIComponent(`Your Angel’s Touch order ${order.orderNumber}`)}`}
                  className="btn btn-outline btn-sm"
                >
                  <Mail className="w-3.5 h-3.5" /> Email
                </a>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
