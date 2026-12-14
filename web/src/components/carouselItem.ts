import { availableStockOf, type ProductCardData, type ReviewStat } from '@/lib/data';
import { defaultVariant } from '@/lib/cart';
import { money, productImageUrl } from '@/lib/format';

/**
 * Plain, serializable shape for a homepage carousel card. Server wrappers
 * build it from database rows; client cards only ever receive this shape.
 */
export type CarouselProductItem = {
  id: number;
  href: string;
  name: string;
  image: string;
  photo: boolean;
  badge: string;
  subline: string;
  description: string;
  price: string;
  compareAt: string | null;
  variantLabel: string | null;
  variantDot: boolean;
  rating: number;
  reviews: number;
  inStock: boolean;
  variantId: number | null;
  bestSeller: boolean;
};

export function toCarouselItem(
  product: ProductCardData,
  stats: Record<number, ReviewStat>,
): CarouselProductItem {
  const isMug = product.category.slug === 'mugs';
  const chosen = defaultVariant(product.variants);
  const image = productImageUrl(product.image);
  const unitPrice = Number(chosen?.price ?? product.price);
  const compareAt = product.compareAtPrice ? Number(product.compareAtPrice) : 0;
  const stat = stats[product.id];

  return {
    id: product.id,
    href: `/${product.category.slug}/${product.slug}`,
    name: product.name,
    image,
    photo: /\.(jpe?g|png|webp|gif)(\?|$)/i.test(image),
    badge: isMug ? 'Ceramic Mug' : 'Candle',
    subline: isMug ? (product.design ?? product.category.name) : (product.scentFamily ?? 'Scented candle'),
    description: product.shortDescription ?? '',
    price: money(unitPrice),
    compareAt: compareAt > unitPrice ? money(compareAt) : null,
    variantLabel: chosen?.label ?? (isMug ? 'Hand-glazed stoneware' : 'Hand-poured soy wax'),
    variantDot: isMug && Boolean(chosen),
    rating: stat?.average ?? 0,
    reviews: stat?.count ?? 0,
    inStock: chosen ? chosen.stock > 0 : availableStockOf(product) > 0,
    variantId: chosen?.id ?? null,
    bestSeller: product.isBestSeller,
  };
}
