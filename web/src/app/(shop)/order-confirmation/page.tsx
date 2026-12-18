import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CheckCircle2, Package, Truck } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/session';
import { GcashPaymentPanel } from '@/components/payments/GcashPaymentPanel';
import { formatDate, money, paymentStatusBadge, paymentStatusLabel, productImageUrl } from '@/lib/format';
import { syncOnlinePayment } from '@/lib/online-payments';
import { FREE_DELIVERY_THRESHOLD, ORDER_STATUSES, STORE_PHONE } from '@/lib/constants';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Order Confirmation' };

export default async function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; payment?: string; paid?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account/orders');

  const { order: orderNumber, payment: paymentFlag } = await searchParams;
  if (!orderNumber) redirect('/account/orders');

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      ...(user.role === 'admin' ? {} : { userId: user.id }),
    },
    include: {
      items: true,
      history: { orderBy: { createdAt: 'asc' } },
      // Never load the receipt bytes here: the image can be 5 MB and this card
      // only needs the reference, decision and note. The file is served by
      // /proof/[id] on demand.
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

  // The webhook may not have arrived yet; ask the provider once.
  if (order.paymentMethod === 'online' && order.paymentStatus !== 'paid' && order.paymentSessionId) {
    const settled = await syncOnlinePayment(order);
    if (settled) {
      order.paymentStatus = 'paid';
      order.paidAt = new Date();
    }
  }

  return (
    <section className="shell py-10 lg:py-16">
      <div className="max-w-3xl mx-auto text-center">
        <span className="mx-auto grid place-items-center w-20 h-20 rounded-full bg-sage-soft text-moss border border-sage/30">
          <CheckCircle2 className="w-9 h-9" />
        </span>
        <p className="eyebrow mt-7">Order received</p>
        <h1 className="font-display text-4xl sm:text-5xl mt-3">Thank you, {order.fullName.split(' ')[0]}.</h1>
        <p className="lede mt-4">
          Your order <span className="font-medium text-navy">{order.orderNumber}</span> is in.{' '}
          {order.paymentStatus === 'paid' ? 'Payment received. Thank you.' : order.paymentMethod === 'gcash'
            ? 'Send your GCash payment and upload the receipt so we can pack it.'
            : order.paymentMethod === 'online'
              ? 'Finish the online payment on the secure page so we can pack it.'
              : `We will confirm it by phone shortly at ${order.phone}.`}
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 mt-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl">Order {order.orderNumber}</h2>
                <p className="text-xs text-warmgray/60 mt-1">Placed {formatDate(order.createdAt, true)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge bg-beige/40 text-coffee border-beige">{ORDER_STATUSES[order.status]}</span>
                <span className={`badge ${paymentStatusBadge(order.paymentStatus)}`}>
                  {paymentStatusLabel(order.paymentStatus)}
                </span>
              </div>
            </div>

            <ul className="mt-6 divide-y divide-beige/70">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="w-16 h-16 rounded-lg bg-ivory border border-beige/60 overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={productImageUrl(item.image)} alt={item.productName} className="w-full h-full object-contain p-1.5" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium">{item.productName}</span>
                    <span className="block text-[11px] text-warmgray/60">
                      {item.variantLabel ? `${item.variantLabel} · ` : ''}Qty {item.quantity} · {item.categoryName}
                    </span>
                  </span>
                  <span className="text-sm">{money(item.subtotal)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-6 border-t border-beige pt-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-warmgray">Subtotal</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-warmgray">Delivery</dt>
                <dd>{Number(order.deliveryFee) > 0 ? money(order.deliveryFee) : 'Free'}</dd>
              </div>
              <div className="flex justify-between text-base pt-2">
                <dt className="font-medium">
                  Total{' '}
                  {order.paymentMethod === 'gcash'
                    ? '(GCash)'
                    : order.paymentMethod === 'online'
                      ? '(Online)'
                      : '(COD)'}
                </dt>
                <dd className="font-display text-2xl">{money(order.total)}</dd>
              </div>
            </dl>
          </div>

          {order.paymentMethod === 'gcash' ? (
            <GcashPaymentPanel
              orderNumber={order.orderNumber}
              total={order.total}
              paymentStatus={order.paymentStatus}
              latestProof={order.paymentProofs[0] ?? null}
            />
          ) : order.paymentMethod === 'online' ? (
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl">Online payment</h2>
                <span className={`badge ${paymentStatusBadge(order.paymentStatus)}`}>
                  {paymentStatusLabel(order.paymentStatus)}
                </span>
              </div>

              {order.paymentStatus === 'refunded' || order.status === 'cancelled' ? <p className="mt-3">This payment is closed.</p> : order.paymentStatus === 'paid' ? (
                <div className="alert alert-success mt-4" role="status">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>
                    Payment confirmed by PayMongo. Check your inbox or spam folder for the receipt at{' '}
                    {order.email}.
                  </p>
                </div>
              ) : (
                <>
                  <p className="lede mt-3 text-sm">
                    {paymentFlag === 'cancelled'
                      ? 'The payment was cancelled, so this order is not paid yet. You can finish it now.'
                      : paymentFlag === 'failed'
                        ? 'We could not open the payment page. Please try again, or contact the studio.'
                        : paymentFlag === 'unavailable'
                          ? 'Online payment is switched off right now. Please contact the studio to arrange payment.'
                          : 'The payment has not been completed yet. Finish it on the secure payment page and your order is confirmed right away.'}
                  </p>
                  {order.userId === user.id && (
                    <form method="post" action={`/pay/${encodeURIComponent(order.orderNumber)}`}>
                      <button type="submit" className="btn btn-primary mt-5">Continue to PayMongo</button>
                    </form>
                  )}
                  <p className="hint mt-3">
                    If money already left your account, wait a minute and reload this page.
                  </p>
                </>
              )}
            </div>
          ) : null}

          <div className="card p-6">
            <h2 className="font-display text-xl">Delivery details</h2>
            <div className="grid sm:grid-cols-2 gap-5 mt-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-warmgray/60">Recipient</p>
                <p className="mt-1 font-medium">{order.fullName}</p>
                <p className="text-warmgray">{order.phone}</p>
                <p className="text-warmgray break-all">{order.email}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-warmgray/60">Address</p>
                <p className="mt-1 text-warmgray whitespace-pre-line">{order.deliveryAddress}</p>
              </div>
            </div>
            {order.notes ? (
              <div className="mt-5 pt-4 border-t border-beige/70">
                <p className="text-[11px] uppercase tracking-[0.14em] text-warmgray/60">Notes</p>
                <p className="mt-1 text-sm text-warmgray">{order.notes}</p>
              </div>
            ) : null}
          </div>

          <div className="card p-6">
            <h2 className="font-display text-xl">Order timeline</h2>
            <ol className="mt-4 space-y-4">
              {order.history.map((entry, index) => (
                <li key={entry.id} className="flex gap-3">
                  <span className="mt-0.5 grid place-items-center w-7 h-7 rounded-full bg-ivory text-coffee shrink-0">
                    {index === order.history.length - 1 ? <Package className="w-3.5 h-3.5" /> : <Truck className="w-3.5 h-3.5" />}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{ORDER_STATUSES[entry.status as keyof typeof ORDER_STATUSES] ?? entry.status}</p>
                    {entry.note ? <p className="text-xs text-warmgray mt-0.5">{entry.note}</p> : null}
                    <p className="text-[11px] text-warmgray/60 mt-0.5">{formatDate(entry.createdAt, true)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-32">
          <div className="card p-6">
            <h2 className="font-display text-xl">What happens next?</h2>
            {order.paymentStatus === 'paid' ? <p className="mt-4 text-sm">Your payment is confirmed. Track your order in your account.</p> : order.paymentMethod === 'gcash' ? (
              <ul className="mt-4 space-y-3 text-sm text-warmgray">
                <li>1. Send the total to our GCash number.</li>
                <li>2. Upload the GCash receipt with its reference number.</li>
                <li>3. We verify the payment, then pack your pieces.</li>
              </ul>
            ) : order.paymentMethod === 'online' ? (
              <ul className="mt-4 space-y-3 text-sm text-warmgray">
                <li>1. Finish the payment on the secure page.</li>
                <li>2. We are told the moment it clears.</li>
                <li>3. We pack your pieces and hand them to the rider.</li>
              </ul>
            ) : (
              <ul className="mt-4 space-y-3 text-sm text-warmgray">
                <li>1. We call to confirm your address and order.</li>
                <li>2. We pack your pieces by hand.</li>
                <li>3. The rider collects cash on delivery.</li>
              </ul>
            )}
            <p className="hint mt-4">Questions? Call {STORE_PHONE}.</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <Link href="/account/orders" className="btn btn-primary btn-block">Track my order</Link>
            <Link href="/candles" className="btn btn-outline btn-block">Keep shopping</Link>
          </div>
          <p className="text-[11px] text-warmgray/60 text-center">
            Free delivery applies to orders over {money(FREE_DELIVERY_THRESHOLD)}.
          </p>
        </aside>
      </div>
    </section>
  );
}
