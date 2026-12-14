import Link from 'next/link';
import { ArrowRight, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { getCartSummary } from '@/lib/cart';
import { productImageUrl, money } from '@/lib/format';
import { FREE_DELIVERY_THRESHOLD } from '@/lib/constants';
import { removeCartAction, updateCartAction, clearCartAction } from '@/lib/actions/cart';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Your Cart' };

export default async function CartPage() {
  const { items, totals } = await getCartSummary();

  if (!items.length) {
    return (
      <section className="shell py-20 lg:py-28">
        <div className="mx-auto max-w-xl text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-beige bg-white text-coffee shadow-soft">
            <ShoppingBag className="h-8 w-8" />
          </span>
          <p className="eyebrow mt-8">Your cart</p>
          <h1 className="font-display mt-4 text-4xl sm:text-5xl">Nothing here yet</h1>
          <p className="lede mt-4">
            Your cart is waiting for something warm. Browse the candle shelf or find a mug that feels like yours.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/candles" className="btn btn-primary">Shop candles</Link>
            <Link href="/mugs" className="btn btn-outline">Shop mugs</Link>
          </div>
        </div>
      </section>
    );
  }

  const progress = Math.min(100, Math.round((totals.subtotal / FREE_DELIVERY_THRESHOLD) * 100));

  return (
    <section className="shell py-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow eyebrow-line">Your cart</p>
          <h1 className="font-display mt-4 text-4xl sm:text-5xl">A little basket of comfort</h1>
          <p className="lede mt-3">
            {totals.count} item{totals.count === 1 ? '' : 's'} · prices and stock are checked again at checkout.
          </p>
        </div>
        <Link href="/candles" className="btn btn-ghost btn-sm">Continue shopping</Link>
      </div>

      {totals.problems > 0 ? (
        <div className="alert alert-warn mt-8" role="alert">
          <p>
            Some lines need attention before checkout. Remove or adjust the highlighted items, or they will be excluded
            from your total.
          </p>
        </div>
      ) : null}

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {items.map((item) => {
            const image = item.product ? productImageUrl(item.product.image) : productImageUrl(null);
            const category = item.product?.category.slug === 'mugs' ? 'mugs' : 'candles';
            return (
              <article
                key={item.key}
                className={`rounded-xl border bg-cream p-4 shadow-soft sm:p-5 ${
                  item.issue ? 'border-blush/90 bg-blush/10' : 'border-beige/90'
                }`}
              >
                <div className="flex gap-4 sm:gap-5">
                  <Link
                    href={item.product ? `/${category}/${item.product.slug}` : '/candles'}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-beige/60 bg-ivory sm:h-28 sm:w-28"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={item.product?.name ?? 'Product'} className="h-full w-full object-contain p-2" />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-xl leading-snug">
                          {item.product ? (
                            <Link href={`/${category}/${item.product.slug}`} className="transition hover:text-coffee">
                              {item.product.name}
                            </Link>
                          ) : (
                            'Unavailable product'
                          )}
                        </h2>
                        <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-coffee">
                          {item.variant ? item.variant.label : item.product?.category.name}
                        </p>
                        {item.issue ? (
                          <p className="mt-1.5 text-xs text-[#a24b41]">{item.issueMessage}</p>
                        ) : null}
                      </div>
                      <p className="font-display text-lg">{money(item.lineTotal)}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                      <form action={updateCartAction} className="flex flex-wrap items-center gap-3">
                        <input type="hidden" name="key" value={item.key} />
                        <div className="qty">
                          <input
                            type="number"
                            name="quantity"
                            min={1}
                            max={Math.max(1, item.available)}
                            defaultValue={item.quantity}
                            aria-label={`Quantity for ${item.product?.name ?? 'item'}`}
                            className="!w-14"
                          />
                        </div>
                        <button type="submit" className="btn btn-ghost btn-sm">Update</button>
                      </form>

                      <form action={removeCartAction}>
                        <input type="hidden" name="key" value={item.key} />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-warmgray/60 transition hover:text-[#a24b41]"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          <div className="flex items-center justify-between pt-2">
            <Link href="/search" className="text-[10px] uppercase tracking-[0.12em] text-warmgray/60 transition hover:text-coffee">
              Looking for something else?
            </Link>
            <form action={clearCartAction}>
              <button
                type="submit"
                className="text-[10px] uppercase tracking-[0.12em] text-warmgray/60 transition hover:text-[#a24b41]"
              >
                Clear cart
              </button>
            </form>
          </div>
        </div>

        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft lg:sticky lg:top-28">
            <h2 className="font-display text-2xl">Order summary</h2>

            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-warmgray">Subtotal</dt>
                <dd className="font-medium">{money(totals.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-warmgray">Delivery</dt>
                <dd className="font-medium">{totals.delivery > 0 ? money(totals.delivery) : 'Free'}</dd>
              </div>
              <div className="rule my-2" />
              <div className="flex items-center justify-between text-base">
                <dt className="font-medium">Total</dt>
                <dd className="font-display text-2xl">{money(totals.total)}</dd>
              </div>
            </dl>

            {totals.freeShippingGap > 0 ? (
              <div className="mt-5">
                <div className="flex items-center gap-2 text-xs text-coffee">
                  <Truck className="w-4 h-4" /> Add {money(totals.freeShippingGap)} for free delivery
                </div>
                <div className="bar mt-2"><span style={{ width: `${progress}%` }} /></div>
              </div>
            ) : (
              <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-moss">
                <Truck className="w-4 h-4" /> Free delivery unlocked
              </p>
            )}

            <Link
              href={totals.problems ? '/cart' : '/checkout'}
              className={`btn btn-primary btn-block mt-6 ${totals.problems ? 'is-disabled' : ''}`}
              aria-disabled={totals.problems > 0}
              tabIndex={totals.problems ? -1 : undefined}
            >
              Checkout <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="hint mt-3 text-center">GCash or cash on delivery · free over {money(FREE_DELIVERY_THRESHOLD)}</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
