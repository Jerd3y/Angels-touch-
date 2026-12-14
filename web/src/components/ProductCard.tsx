import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { addToCartAction } from '@/lib/actions/cart';
import { SubmitButton } from './SubmitButton';
import { money } from '@/lib/format';
import { availableStockOf, type ProductCardData } from '@/lib/data';
import { defaultVariant } from '@/lib/cart';
import { LOW_STOCK_THRESHOLD } from '@/lib/constants';
import { productImageUrl } from '@/lib/format';
import { ProductImage } from './ProductImage';

function stockLabel(quantity: number) {
  if (quantity <= 0) return { text: 'Sold out', dot: 'bg-beige', tone: 'text-warmgray' };
  if (quantity <= LOW_STOCK_THRESHOLD) return { text: `Only ${quantity} left`, dot: 'bg-clay', tone: 'text-coffee' };
  return { text: 'In stock', dot: 'bg-sage', tone: 'text-moss' };
}

export function ProductCard({
  product,
  returnTo,
}: {
  product: ProductCardData;
  returnTo: string;
  index?: number;
}) {
  const available = availableStockOf(product);
  const stock = stockLabel(available);
  const chosen = defaultVariant(product.variants);
  const inStock = available > 0;
  const href = `/${product.category.slug}/${product.slug}`;
  const imageSrc = productImageUrl(product.image);
  // Photos fill the frame; the drawn illustrations keep their white space.
  const isPhoto = /\.(jpe?g|png|webp|gif)(\?|$)/i.test(imageSrc);
  const subline =
    product.category.slug === 'candles'
      ? product.scentFamily ?? 'Scented candle'
      : product.design ?? 'Ceramic mug';
  const variantLabel = chosen?.label ?? (product.category.slug === 'mugs' ? 'Hand-glazed stoneware' : 'Hand-poured soy wax');

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.05rem] border border-beige/90 bg-cream shadow-soft transition duration-500 hover:-translate-y-1 hover:border-clay/50 hover:shadow-lift">
      <Link href={href} className="card-media relative block aspect-[4/5]" aria-label={`View ${product.name}`}>
        <ProductImage
          src={imageSrc}
          alt={product.name}
          className={
            isPhoto
              ? '!object-cover transition-transform duration-700 group-hover:scale-[1.035]'
              : '!object-contain p-5 transition-transform duration-700 group-hover:scale-[1.035] sm:p-7'
          }
        />
        <span className="absolute left-3 top-3 badge border-sage/50 bg-sage-soft/90 text-sage-ink backdrop-blur-sm">
          {product.category.slug === 'mugs' ? 'Ceramic Mug' : 'Candle'}
        </span>
        {!inStock ? (
          <>
            <span className="absolute inset-0 bg-ivory/65" />
            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 badge border-navy bg-navy text-ivory">Sold out</span>
          </>
        ) : available <= LOW_STOCK_THRESHOLD ? (
          <span className="absolute right-3 top-3 badge border-clay bg-clay text-navy">Few left</span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-coffee">{subline}</p>
        <h3 className="font-display text-[1.18rem] leading-[1.35] mt-2 line-clamp-2 min-h-[2.9rem]">
          <Link href={href} className="transition hover:text-coffee">
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 min-h-[2.6rem] text-[13px] leading-[1.65] text-warmgray/90">
          {product.shortDescription}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-[1.35rem] leading-none">{money(product.price)}</p>
              <p className="mt-1.5 text-[10px] tracking-[0.08em] text-warmgray/80">
                {variantLabel}
                {chosen && Number(chosen.price) !== Number(product.price) ? (
                  <span className="text-coffee"> · {money(chosen.price)}</span>
                ) : null}
              </p>
            </div>
            <span className={`mb-0.5 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${stock.tone}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${stock.dot}`} aria-hidden />
              {stock.text}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Link
              href={href}
              className="text-[10px] font-semibold uppercase tracking-[0.16em] text-navy/70 underline-offset-4 transition hover:text-coffee hover:underline"
            >
              Details
            </Link>
            <span className="h-3 w-px bg-beige" aria-hidden />
            {inStock ? (
              <form action={addToCartAction} className="ml-auto">
                <input type="hidden" name="product_id" value={product.id} />
                {chosen ? <input type="hidden" name="variant_id" value={chosen.id} /> : null}
                <input type="hidden" name="quantity" value="1" />
                <input type="hidden" name="return_to" value={returnTo} />
                <SubmitButton
                  className="btn btn-primary btn-sm"
                  disabled={chosen ? chosen.stock <= 0 : false}
                  ariaLabel={`Add ${product.name} to cart`}
                  pendingLabel="Adding…"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Add to cart
                </SubmitButton>
              </form>
            ) : (
              <button type="button" className="btn btn-outline btn-sm ml-auto" disabled>
                Sold out
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
