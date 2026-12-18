import { emailReady } from '@/lib/payment-mail';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckoutForm } from '@/components/CheckoutForm';
import { getCurrentUser } from '@/lib/session';
import { getCartSummary } from '@/lib/cart';
import { gcashDetails } from '@/lib/payments';
import { paymongoStatus } from '@/lib/paymongo';
import { productImageUrl, money } from '@/lib/format';
import {
  DELIVERY_AREA,
  DELIVERY_ESTIMATE,
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
} from '@/lib/constants';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Checkout' };

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/checkout');

  const { items, totals } = await getCartSummary();

  if (!items.length) {
    return (
      <section className="shell py-20 text-center">
        <p className="eyebrow">Checkout</p>
        <h1 className="font-display text-4xl mt-4">Your cart is empty</h1>
        <p className="lede mt-4">Add a candle or a mug before checking out.</p>
        <div className="flex justify-center gap-3 mt-8">
          <Link href="/candles" className="btn btn-primary">Shop candles</Link>
          <Link href="/mugs" className="btn btn-outline">Shop mugs</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="shell py-10 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow eyebrow-line">Checkout</p>
          <h1 className="font-display mt-4 text-4xl sm:text-5xl">Almost yours</h1>
          <p className="lede mt-3">Signed in as {user.email}. Confirm where we should send it.</p>
        </div>
        <Link href="/cart" className="btn btn-ghost btn-sm">Back to cart</Link>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <CheckoutForm
            defaults={{
              fullName: user.fullName,
              email: user.email,
              phone: user.phone ?? '',
            }}
            gcash={gcashDetails()}
            online={paymongoStatus().configured}
            total={money(totals.total)}
            receipts={emailReady()}
          />
        </div>

        <aside className="lg:col-span-5">
          <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft lg:sticky lg:top-28">
            <h2 className="font-display text-2xl">Your order</h2>
            <ul className="mt-5 space-y-4">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-3">
                  <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-beige/60 bg-ivory">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={productImageUrl(item.product?.image)}
                      alt={item.product?.name ?? 'Product'}
                      className="h-full w-full object-contain p-1"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.product?.name}</span>
                    <span className="block text-[10px] uppercase tracking-[0.1em] text-warmgray/60">
                      {item.variant ? `${item.variant.label} · ` : ''}Qty {item.quantity}
                    </span>
                  </span>
                  <span className="text-sm">{money(item.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-6 space-y-3 border-t border-beige/80 pt-5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-warmgray">Subtotal</dt>
                <dd>{money(totals.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-warmgray">Delivery</dt>
                <dd>{totals.delivery > 0 ? money(totals.delivery) : 'Free'}</dd>
              </div>
              <div className="flex items-center justify-between pt-2 text-base">
                <dt className="font-medium">Total</dt>
                <dd className="font-display text-2xl">{money(totals.total)}</dd>
              </div>
            </dl>

            <p className="hint mt-4">Free delivery on orders over {money(FREE_DELIVERY_THRESHOLD)}.</p>
          </div>

          <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft">
            <h2 className="font-display text-xl">Delivery</h2>
            <ul className="mt-4 space-y-3 text-sm text-warmgray">
              <li>
                <span className="font-medium text-navy">Estimated {DELIVERY_ESTIMATE}</span> in {DELIVERY_AREA}, counted
                after we confirm your order.
              </li>
              <li>
                <span className="font-medium text-navy">We call first.</span> We ring the number you give us to check the
                address and the items, then we pack.
              </li>
              <li>
                <span className="font-medium text-navy">Follow every step.</span> Your order status stays available in
                your account.
              </li>
            </ul>
            <p className="hint mt-4">
              Delivery is {money(DELIVERY_FEE)}. It is free on orders over {money(FREE_DELIVERY_THRESHOLD)}.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
