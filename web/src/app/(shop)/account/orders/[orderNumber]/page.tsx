import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ImageOff,
  XCircle,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CancelOrderForm } from '@/components/account/CancelOrderForm';
import { GcashPaymentPanel } from '@/components/payments/GcashPaymentPanel';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import {
  formatDate,
  money,
  orderStatusBadge,
  paymentLabel,
  paymentStatusBadge,
  paymentStatusLabel,
  productImageUrl,
} from '@/lib/format';
import { ORDER_STATUSES, ORDER_STATUS_STEPS } from '@/lib/constants';

export const metadata: Metadata = { title: 'Order details' };

export default async function AccountOrderDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ cancel?: string }>;
}) {
  const { orderNumber } = await params;
  const user = await requireUser(`/account/orders/${encodeURIComponent(orderNumber)}`);
  const { cancel } = await searchParams;

  const order = await prisma.order.findFirst({
    where: { orderNumber, userId: user.id },
    include: {
      items: {
        orderBy: { id: 'asc' },
        include: {
          product: { select: { slug: true, category: { select: { slug: true } } } },
        },
      },
      history: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      // Summary only: the receipt image is fetched by /proof/[id] when opened.
      paymentProofs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          gcashReference: true,
          decision: true,
          reviewNote: true,
          reviewedAt: true,
          createdAt: true,
        },
      },
    },
    relationLoadStrategy: 'join',
  });

  if (!order) notFound();

  const isCancelled = order.status === 'cancelled';
  const currentStep = ORDER_STATUS_STEPS.indexOf(
    order.status as (typeof ORDER_STATUS_STEPS)[number],
  );
  const stepIndex = currentStep === -1 ? 0 : currentStep;

  const stepNotes = new Map<string, string>();
  for (const entry of order.history) {
    if (entry.note && !stepNotes.has(entry.status)) stepNotes.set(entry.status, entry.note);
  }

  return (
    <section className="shell pt-10 pb-20">
      <Link
        href="/account/orders"
        className="text-[11px] uppercase tracking-[0.18em] text-coffee hover:underline inline-flex items-center gap-2"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> All orders
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-5 mt-6">
        <div>
          <p className="eyebrow">Order tracking</p>
          <h1 className="font-display text-3xl sm:text-4xl mt-3">{order.orderNumber}</h1>
          <p className="lede mt-3">
            Placed on {formatDate(order.createdAt, true)} · {paymentLabel(order.paymentMethod)} ·{' '}
            {paymentStatusLabel(order.paymentStatus)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge !px-4 !py-2 ${orderStatusBadge(order.status)}`}>
            {ORDER_STATUSES[order.status]}
          </span>
          <span className={`badge !px-4 !py-2 ${paymentStatusBadge(order.paymentStatus)}`}>
            {paymentStatusLabel(order.paymentStatus)}
          </span>
        </div>
      </div>

      {cancel === 'done' ? (
        <div className="alert alert-success mt-6" role="status">
          <p>Your order has been cancelled and the reserved stock released.</p>
        </div>
      ) : null}
      {cancel === 'blocked' ? (
        <div className="alert alert-error mt-6" role="status">
          <XCircle className="w-4 h-4 shrink-0" />
          <p>That order can no longer be cancelled. Please contact us.</p>
        </div>
      ) : null}

      <div className="card p-7 lg:p-9 mt-10">
        {isCancelled ? (
          <div className="alert alert-error">
            <XCircle className="w-4 h-4 shrink-0" />
            <div>
              <p className="text-sm font-medium">This order was cancelled.</p>
              <p className="text-xs mt-1">
                Any reserved stock has been released. If you paid in advance, we will refund you within 3–5 days.
              </p>
            </div>
          </div>
        ) : (
          <>
            <h2 className="font-display text-lg">Delivery progress</h2>
            <ol className="mt-8 grid sm:grid-cols-5 gap-y-8 gap-x-2">
              {ORDER_STATUS_STEPS.map((step, index) => {
                const done = index <= stepIndex;
                const isCurrent = index === stepIndex;
                const note = stepNotes.get(step);

                return (
                  <li key={step} className="relative text-center sm:text-left">
                    {index < stepIndex ? (
                      <span className="absolute top-4 left-[1.35rem] sm:left-[3.1rem] right-0 h-px bg-coffee/30 hidden sm:block" />
                    ) : null}
                    <span
                      className={`relative grid place-items-center w-8 h-8 rounded-full border mx-auto sm:mx-0 ${
                        done ? 'bg-navy border-navy text-ivory' : 'bg-ivory border-beige text-warmgray/30'
                      }`}
                    >
                      {done && !isCurrent ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <span className="text-[11px] font-medium">{index + 1}</span>
                      )}
                    </span>
                    <p className={`text-xs mt-3 font-medium ${done ? 'text-navy' : 'text-warmgray/60'}`}>
                      {ORDER_STATUSES[step]}
                    </p>
                    {isCurrent ? <p className="text-[11px] text-coffee mt-1">Current step</p> : null}
                    {note ? <p className="text-[11px] text-warmgray/60 mt-1 leading-snug">{note}</p> : null}
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {!isCancelled && order.history.length > 1 ? (
          <details className="mt-8 pt-6 border-t border-beige/70">
            <summary className="text-xs text-coffee cursor-pointer">View status history</summary>
            <ul className="mt-4 space-y-3">
              {[...order.history].reverse().map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                  <span className="font-medium text-navy">
                    {ORDER_STATUSES[entry.status as keyof typeof ORDER_STATUSES] ?? entry.status}
                  </span>
                  <span className="text-warmgray/60">{formatDate(entry.createdAt, true)}</span>
                  {entry.note ? <span className="text-warmgray">{entry.note}</span> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 mt-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          {order.paymentMethod === 'gcash' ? (
            <GcashPaymentPanel
              orderNumber={order.orderNumber}
              total={order.total}
              paymentStatus={order.paymentStatus}
              latestProof={order.paymentProofs[0] ?? null}
            />
          ) : order.paymentMethod === 'online' ? (
            <section className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl">Online payment</h2>
                <span className={`badge ${paymentStatusBadge(order.paymentStatus)}`}>
                  {paymentStatusLabel(order.paymentStatus)}
                </span>
              </div>
              {order.paymentStatus === 'refunded' || order.status === 'cancelled' ? <p className="mt-3">This payment is closed.</p> : order.paymentStatus === 'paid' ? (
                <p className="mt-4 text-sm text-warmgray">
                  Your payment was received{order.paidAt ? ` on ${formatDate(order.paidAt, true)}` : ''}. Thank you.
                </p>
              ) : (
                <>
                  <p className="mt-4 text-sm text-warmgray">
                    The payment for this order is not complete yet. Pay now and we will start packing it.
                  </p>
                  {order.userId === user.id && (
                    <form method="post" action={`/pay/${encodeURIComponent(order.orderNumber)}`}>
                      <button type="submit" className="btn btn-primary btn-sm mt-4">Continue to PayMongo</button>
                    </form>
                  )}
                </>
              )}
            </section>
          ) : null}

          <div className="card overflow-hidden">
            <h2 className="font-display text-lg px-6 py-5 border-b border-beige/70">Items in this order</h2>
            <ul className="divide-y divide-beige/60">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-6 py-5">
                  {item.image ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={productImageUrl(item.image)}
                      alt={item.productName}
                      className="w-20 h-20 rounded-xl border border-beige/70 bg-white object-contain p-2 shrink-0"
                      loading="lazy"
                    />
                  ) : (
                    <span className="w-20 h-20 rounded-xl bg-ivory grid place-items-center text-warmgray/30 shrink-0">
                      <ImageOff className="w-5 h-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    {item.product ? (
                      <Link
                        href={`/${item.product.category.slug}/${item.product.slug}`}
                        className="text-sm font-medium hover:text-coffee transition"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="text-sm font-medium">{item.productName}</p>
                    )}
                    {item.variantLabel ? (
                      <p className="text-xs text-warmgray/60 mt-0.5">{item.variantLabel}</p>
                    ) : null}
                    <p className="text-xs text-warmgray/60 mt-0.5">{item.categoryName ?? ''}</p>
                    <p className="text-xs text-warmgray mt-1">
                      {item.quantity} × {money(item.unitPrice)}
                    </p>
                  </div>
                  <p className="text-sm font-medium shrink-0">{money(item.subtotal)}</p>
                </li>
              ))}
            </ul>
          </div>

          {order.notes ? (
            <div className="card p-6">
              <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Your note</h3>
              <p className="text-sm text-warmgray mt-3 leading-relaxed">{order.notes}</p>
            </div>
          ) : null}

          {order.status === 'pending' ? <CancelOrderForm orderNumber={order.orderNumber} /> : null}
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="card p-6">
            <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Order summary</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-warmgray">Subtotal</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-warmgray">Delivery</dt>
                <dd>{Number(order.deliveryFee) > 0 ? money(order.deliveryFee) : 'Free'}</dd>
              </div>
              <div className="flex justify-between pt-3 border-t border-beige/70 font-medium text-base">
                <dt>Total</dt>
                <dd>{money(order.total)}</dd>
              </div>
              <div className="flex justify-between text-xs text-warmgray/60">
                <dt>Payment</dt>
                <dd>{paymentLabel(order.paymentMethod)}</dd>
              </div>
            </dl>
          </div>

          <div className="card p-6">
            <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Delivering to</h3>
            <address className="not-italic text-sm text-warmgray mt-3 leading-relaxed">
              <strong className="text-navy font-medium block">{order.fullName}</strong>
              {order.deliveryAddress.split('\n').map((line, index) => (
                <span key={index} className="block">{line}</span>
              ))}
              <span className="block mt-1">{order.phone}</span>
              <span className="block break-all">{order.email}</span>
            </address>
          </div>

          <div className="card bg-ivory/70 p-6">
            <h3 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Questions?</h3>
            <p className="text-sm text-warmgray mt-3">
              Quote order number <strong className="text-navy">{order.orderNumber}</strong> and we will help right
              away.
            </p>
            <Link href="/contact" className="btn btn-outline btn-block btn-sm mt-5">
              Message the studio
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
