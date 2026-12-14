'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Crown, Heart, ShoppingBag } from 'lucide-react';
import { addToCartAction } from '@/lib/actions/cart';
import { SubmitButton } from './SubmitButton';
import { Stars } from './Stars';
import type { CarouselProductItem } from './carouselItem';

/**
 * One product card for the mugs and candles marquees. It works in a plain
 * column too: the same card is used for the manual-scroll fallback shown
 * when a shopper prefers reduced motion.
 */
export function ProductMarqueeCard({
  item,
  saved,
  onToggle,
}: {
  item: CarouselProductItem;
  saved: boolean;
  onToggle: (id: number) => void;
}) {
  const [flash, setFlash] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function handleWishlist() {
    onToggle(item.id);
    setFlash(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(false), 1500);
  }

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-[1.5rem] border bg-card transition duration-500 hover:-translate-y-1.5 hover:shadow-lift ${
        item.bestSeller ? 'border-navy shadow-lift' : 'border-sand shadow-soft hover:border-clay/50'
      }`}
    >
      <div className="relative m-2.5 mb-0 overflow-hidden rounded-[1.15rem] border border-sand/60 bg-cream">
        <Link href={item.href} className="block aspect-[4/5]" aria-label={`View ${item.name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            decoding="async"
            width={640}
            height={800}
            className={`h-full w-full transition-transform duration-[900ms] ease-out group-hover:scale-[1.05] ${
              item.photo ? 'object-cover' : 'object-contain p-6'
            }`}
          />
        </Link>

        <span className="badge absolute left-3 top-3 border-sand bg-sage-soft/95 text-coffee backdrop-blur-sm">
          {item.badge}
        </span>
        {item.bestSeller ? (
          <span className="badge absolute left-3 top-[2.65rem] gap-1.5 border-navy bg-navy text-ivory">
            <Crown className="h-3 w-3 text-gold" aria-hidden />
            Best Seller
          </span>
        ) : null}
        {!item.inStock ? (
          <span className="badge absolute bottom-3 left-1/2 -translate-x-1/2 border-navy bg-navy text-ivory">
            Sold out
          </span>
        ) : null}

        <button
          type="button"
          onClick={handleWishlist}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full border border-sand/70 bg-paper/95 text-navy shadow-soft backdrop-blur transition duration-200 hover:scale-105 hover:border-clay/60 hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          <Heart
            className={`h-4 w-4 transition duration-200 ${saved ? 'scale-110 fill-clay text-clay' : ''}`}
            aria-hidden
          />
        </button>

        {flash ? (
          <span
            role="status"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-navy px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-ivory shadow-soft"
          >
            {saved ? 'Saved' : 'Removed'}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.24em] text-muted">{item.subline}</p>
        <h3 className="mt-2 font-display text-[1.3rem] leading-[1.3]">
          <Link href={item.href} className="transition hover:text-coffee">
            {item.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 min-h-[2.6rem] text-[13px] leading-[1.65] text-warmgray">
          {item.description}
        </p>

        <div className="mt-3 flex items-center gap-2 text-[11px] text-warmgray">
          {item.reviews > 0 ? (
            <>
              <Stars rating={item.rating} size="w-3.5 h-3.5" colour="text-star" />
              <span className="font-medium text-navy">{item.rating.toFixed(1)}</span>
              <span className="text-muted">({item.reviews})</span>
            </>
          ) : (
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted">No reviews yet</span>
          )}
        </div>

        {item.variantLabel ? (
          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-coffee">
            {item.variantDot ? (
              <span className="h-2.5 w-2.5 rounded-full border border-sand bg-blush" aria-hidden />
            ) : null}
            {item.variantLabel}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          {item.inStock ? (
            <form action={addToCartAction} className="mt-0"
              onSubmit={() => {
                // The action returns to the page top; remember the shopper's place.
                try {
                  window.sessionStorage.setItem('at-return-scroll', String(window.scrollY));
                } catch {
                  // Storage can be blocked; the page still works without it.
                }
              }}
            >
              <input type="hidden" name="product_id" value={item.id} />
              {item.variantId ? <input type="hidden" name="variant_id" value={item.variantId} /> : null}
              <input type="hidden" name="quantity" value="1" />
              <input type="hidden" name="return_to" value="/" />
              <SubmitButton
                className="btn btn-primary btn-block"
                pendingLabel="Adding…"
                ariaLabel={`Add ${item.name} to cart`}
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> Add to Cart
              </SubmitButton>
            </form>
          ) : (
            <button type="button" disabled className="btn btn-outline btn-block mt-0">
              Sold out
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
