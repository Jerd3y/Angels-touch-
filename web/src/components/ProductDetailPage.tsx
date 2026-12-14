import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Coffee, Flame, Leaf, PackageCheck, Sparkles } from 'lucide-react';
import { ProductGallery } from './ProductGallery';
import { ProductPurchasePanel } from './ProductPurchasePanel';
import { ProductCard } from './ProductCard';
import { Stars } from './Stars';
import {
  availableStockOf,
  catalogProducts,
  getApprovedReviewsForProduct,
  getProductBySlug,
  getUserReviewForProduct,
} from '@/lib/data';
import { getCurrentUser } from '@/lib/session';
import { submitReviewAction } from '@/lib/actions/account';
import { formatDate, money, timeAgo } from '@/lib/format';

export async function ProductDetailPage({
  categorySlug,
  slug,
  searchParams,
}: {
  categorySlug: 'candles' | 'mugs';
  slug: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  // The product and its related pieces do not depend on each other, so both
  // start at once. Same for the session, the reviews and the visitor's own
  // review: one round of database work instead of five.
  const [product, relatedResult] = await Promise.all([
    getProductBySlug(slug),
    catalogProducts({ categorySlug, perPage: 4, sort: 'newest' }),
  ]);
  if (!product || product.category.slug !== categorySlug) notFound();

  const userPromise = getCurrentUser();
  const [user, reviews, ownReview] = await Promise.all([
    userPromise,
    getApprovedReviewsForProduct(product.id),
    userPromise.then((current) => (current ? getUserReviewForProduct(current.id, product.id) : null)),
  ]);
  const rating = {
    count: reviews.length,
    average: reviews.length
      ? Math.round((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length) * 10) / 10
      : 0,
  };
  const available = availableStockOf(product);
  const isCandles = categorySlug === 'candles';
  const details = isCandles ? product.candleDetails : product.mugDetails;

  const images = product.images.map((image) => image.image);
  if (product.image && !images.includes(product.image)) images.unshift(product.image);
  if (!images.length && product.image) images.push(product.image);

  const related = relatedResult.items.filter((item) => item.id !== product.id).slice(0, 3);

  const cartFlag = typeof searchParams.cart === 'string' ? searchParams.cart : '';
  const cartError = typeof searchParams.cart_error === 'string' ? searchParams.cart_error : '';
  const reviewFlag = typeof searchParams.review === 'string' ? searchParams.review : '';

  return (
    <>
      <section className="shell pt-7">
        <nav
          className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-warmgray/60"
          aria-label="Breadcrumb"
        >
          <Link href="/" className="transition hover:text-coffee">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <Link href={`/${categorySlug}`} className="transition hover:text-coffee">
            {isCandles ? 'Scented Candles' : 'Ceramic Mugs'}
          </Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-coffee">{product.name}</span>
        </nav>
      </section>

      {cartError ? (
        <div className="shell pt-4">
          <div className="alert alert-error" role="alert"><p>{cartError}</p></div>
        </div>
      ) : cartFlag === 'added' ? (
        <div className="shell pt-4">
          <div className="alert alert-success" role="status">
            <p>{product.name} added to your cart. <Link href="/cart" className="underline">View cart</Link></p>
          </div>
        </div>
      ) : null}

      <section className="shell pb-16 pt-8 lg:pb-20">
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="lg:sticky lg:top-28">
            <ProductGallery images={images} alt={product.name} />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge border-beige bg-cream text-coffee">
                {isCandles ? <Flame className="w-3 h-3" /> : <Coffee className="w-3 h-3" />}
                {isCandles ? 'Scented Candle' : 'Ceramic Mug'}
              </span>
              {isCandles && product.scentFamily ? (
                <span className="badge border-sage/30 bg-sage-soft text-moss">{product.scentFamily}</span>
              ) : null}
              {!isCandles && product.design ? (
                <span className="badge border-sage/30 bg-sage-soft text-moss">{product.design}</span>
              ) : null}
              {available > 0 && available <= 5 ? (
                <span className="badge border-clay bg-clay text-navy">Few left</span>
              ) : null}
            </div>

            <h1 className="font-display mt-5 text-4xl leading-[1.08] sm:text-5xl">{product.name}</h1>

            <div className="mt-4 flex items-center gap-3 text-sm text-warmgray">
              {rating.count ? (
                <>
                  <Stars rating={rating.average} size="w-4 h-4" />
                  <span>
                    {rating.average.toFixed(1)} · {rating.count} review{rating.count === 1 ? '' : 's'}
                  </span>
                </>
              ) : (
                <span className="text-warmgray/60">Be the first to review this piece</span>
              )}
            </div>

            <p className="lede mt-5">{product.shortDescription}</p>

            <ProductPurchasePanel
              productId={product.id}
              basePrice={Number(product.price)}
              totalStock={available}
              variants={product.variants.map((variant) => ({
                id: variant.id,
                label: variant.label,
                price: Number(variant.price),
                stock: variant.stock,
                isDefault: variant.isDefault,
              }))}
              returnTo={`/${categorySlug}/${product.slug}`}
            />

            <div className="mt-8 grid gap-4 border-t border-beige/80 pt-7 sm:grid-cols-3">
              <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.12em] text-coffee">
                <PackageCheck className="h-4 w-4 shrink-0" /> Pay online or cash on delivery
              </div>
              <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.12em] text-coffee">
                <Leaf className="h-4 w-4 shrink-0" /> Small-batch made
              </div>
              <div className="flex items-center gap-2.5 text-[11px] uppercase tracking-[0.12em] text-coffee">
                <Sparkles className="h-4 w-4 shrink-0" /> Wrapped with care
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-beige/60 bg-white/55 paper">
        <div className="shell py-14 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-7">
              <p className="eyebrow eyebrow-line">The details</p>
              <h2 className="font-display mt-4 text-2xl sm:text-3xl">About this piece</h2>
              <div className="lede mt-5 whitespace-pre-line">{product.description}</div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft">
                <h2 className="text-[10px] uppercase tracking-[0.24em] text-coffee">
                  {isCandles ? 'Candle details' : 'Mug details'}
                </h2>
                <dl className="mt-5 space-y-4 text-sm">
                  {isCandles && details && 'scentProfile' in details ? (
                    <>
                      {details.scentProfile ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Scent profile</dt>
                          <dd className="mt-1 leading-relaxed text-warmgray">{details.scentProfile}</dd>
                        </div>
                      ) : null}
                      {details.topNotes ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Top notes</dt>
                          <dd className="mt-1 text-warmgray">{details.topNotes}</dd>
                        </div>
                      ) : null}
                      {details.heartNotes ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Heart notes</dt>
                          <dd className="mt-1 text-warmgray">{details.heartNotes}</dd>
                        </div>
                      ) : null}
                      {details.baseNotes ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Base notes</dt>
                          <dd className="mt-1 text-warmgray">{details.baseNotes}</dd>
                        </div>
                      ) : null}
                      {details.burnTime ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Burn time</dt>
                          <dd className="mt-1 text-warmgray">{details.burnTime}</dd>
                        </div>
                      ) : null}
                      {details.waxType ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Wax</dt>
                          <dd className="mt-1 text-warmgray">{details.waxType}</dd>
                        </div>
                      ) : null}
                    </>
                  ) : null}

                  {!isCandles && details && 'capacity' in details ? (
                    <>
                      {details.design ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Design</dt>
                          <dd className="mt-1 text-warmgray">{details.design}</dd>
                        </div>
                      ) : null}
                      {details.mugColor ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Colour</dt>
                          <dd className="mt-1 text-warmgray">{details.mugColor}</dd>
                        </div>
                      ) : null}
                      {details.capacity ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Capacity</dt>
                          <dd className="mt-1 text-warmgray">{details.capacity}</dd>
                        </div>
                      ) : null}
                      {details.material ? (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Material</dt>
                          <dd className="mt-1 text-warmgray">{details.material}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Dishwasher safe</dt>
                        <dd className="mt-1 text-warmgray">{details.dishwasherSafe ? 'Yes' : 'Hand wash only'}</dd>
                      </div>
                    </>
                  ) : null}

                  <div className="border-t border-beige/70 pt-4">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-warmgray/60">Price</dt>
                    <dd className="mt-1 font-display text-xl">{money(product.price)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-16 lg:py-20" id="reviews">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow eyebrow-line">Verified words</p>
            <h2 className="font-display mt-4 text-3xl sm:text-[2.3rem]">Customer reviews</h2>
          </div>
          {rating.count ? (
            <div className="flex items-center gap-3">
              <Stars rating={rating.average} />
              <span className="text-sm text-warmgray">
                {rating.average.toFixed(1)} out of 5 · {rating.count} review{rating.count === 1 ? '' : 's'}
              </span>
            </div>
          ) : null}
        </div>

        {reviewFlag === 'submitted' ? (
          <div className="alert alert-success mt-6" role="status">
            <p>Thank you! Your review was submitted and will appear once approved.</p>
          </div>
        ) : null}
        {reviewFlag === 'invalid' ? (
          <div className="alert alert-error mt-6" role="alert">
            <p>Please choose a rating and write at least one sentence.</p>
          </div>
        ) : null}
        {reviewFlag === 'rate-limited' ? (
          <div className="alert alert-error mt-6" role="alert">
            <p>You have submitted several reviews in a short time. Please try again later.</p>
          </div>
        ) : null}
        {reviewFlag === 'unverified' ? (
          <div className="alert alert-error mt-6" role="alert">
            <p>Only customers who have ordered this piece can review it.</p>
          </div>
        ) : null}

        <div className="mt-9 grid gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            {reviews.length ? (
              reviews.map((review) => (
                <article key={review.id} className="rounded-xl border border-beige/90 bg-cream p-6 shadow-soft">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-soft text-sm font-medium text-moss">
                        {review.user.fullName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{review.user.fullName}</p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-warmgray/60">
                          Verified purchase · {timeAgo(review.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Stars rating={review.rating} size="w-3.5 h-3.5" />
                  </div>
                  <p className="mt-4 text-sm leading-[1.85] text-warmgray">{review.comment}</p>
                </article>
              ))
            ) : (
              <div className="rounded-xl border border-beige/90 bg-cream p-8 text-center shadow-soft">
                <p className="text-sm text-warmgray">No approved reviews yet. Be the first to share your thoughts.</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft lg:sticky lg:top-28">
              <h3 className="font-display text-xl">{ownReview ? 'Update your review' : 'Write a review'}</h3>
              {user ? (
                <>
                  <p className="hint mt-2">
                    {ownReview
                      ? `You submitted this on ${formatDate(ownReview.createdAt)}. Editing it sends it back for approval.`
                      : 'Reviews are checked before they appear on the site.'}
                  </p>
                  <form action={submitReviewAction} className="mt-5 space-y-4">
                    <input type="hidden" name="product_id" value={product.id} />
                    <input type="hidden" name="slug" value={product.slug} />
                    <input type="hidden" name="category" value={categorySlug} />
                    <div>
                      <label htmlFor="rating" className="label">Rating</label>
                      <select id="rating" name="rating" className="select" defaultValue={String(ownReview?.rating ?? 5)}>
                        {[5, 4, 3, 2, 1].map((value) => (
                          <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="comment" className="label">Your review</label>
                      <textarea
                        id="comment"
                        name="comment"
                        className="textarea"
                        maxLength={600}
                        minLength={10}
                        required
                        defaultValue={ownReview?.comment ?? ''}
                        placeholder="What did you love about it?"
                        suppressHydrationWarning
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-block btn-sm">Submit review</button>
                  </form>
                </>
              ) : (
                <>
                  <p className="lede mt-3 text-sm">Log in to share a review about this piece.</p>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/${categorySlug}/${product.slug}`)}`}
                    className="btn btn-outline btn-sm mt-5"
                  >
                    Log in to review
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="border-t border-beige/60 bg-white/55 paper">
          <div className="shell py-16 lg:py-20">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow eyebrow-line">You may also like</p>
                <h2 className="font-display mt-4 text-3xl">
                  More from {isCandles ? 'the candle shelf' : 'the mug shelf'}
                </h2>
              </div>
              <Link href={`/${categorySlug}`} className="btn btn-ghost btn-sm">View all</Link>
            </div>
            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item, index) => (
                <ProductCard key={item.id} product={item} returnTo={`/${categorySlug}/${product.slug}`} index={index} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
