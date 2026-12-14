import Link from 'next/link';
import type { Metadata } from 'next';
import { Check, EyeOff, Hourglass, Inbox, MessageSquareHeart, Star, Trash2 } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmForm } from '@/components/admin/ConfirmForm';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/format';
import { moderateReviewAction } from '@/lib/actions/admin';

export const metadata: Metadata = { title: 'Reviews · Admin' };

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const filter = params.filter === 'approved' ? 'approved' : 'pending';
  const isApproved = filter === 'approved';

  const [reviews, pending, approved, averageAgg] = await Promise.all([
    prisma.review.findMany({
      where: { isApproved },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        product: {
          select: {
            name: true,
            slug: true,
            category: { select: { slug: true } },
          },
        },
        user: { select: { fullName: true, email: true } },
      },
    }),
    prisma.review.count({ where: { isApproved: false } }),
    prisma.review.count({ where: { isApproved: true } }),
    prisma.review.aggregate({ where: { isApproved: true }, _avg: { rating: true } }),
  ]);

  const flash =
    params.saved === 'approve'
      ? { tone: 'success' as const, message: 'Review published to the storefront.' }
      : params.saved === 'unapprove'
        ? { tone: 'success' as const, message: 'Review unpublished and hidden again.' }
        : params.saved === 'delete'
          ? { tone: 'success' as const, message: 'Review deleted.' }
          : null;

  return (
    <>
      <AdminPageHeader title="Reviews" subtitle="Publish or hide what customers wrote about each piece." action={null} />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {flash ? <AdminFlash tone={flash.tone}>{flash.message}</AdminFlash> : null}

        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-blush/40 text-coffee shrink-0">
              <Hourglass className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{pending}</span>
              <span className="block text-xs text-warmgray/60 mt-1">awaiting review</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{approved}</span>
              <span className="block text-xs text-warmgray/60 mt-1">published</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-beige/50 text-coffee shrink-0">
              <Star className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">
                {(averageAgg._avg.rating ?? 0).toFixed(1)}
              </span>
              <span className="block text-xs text-warmgray/60 mt-1">average published rating</span>
            </span>
          </div>
        </div>

        <div className="card p-4 mt-6 flex flex-wrap gap-2">
          <Link href="/admin/reviews?filter=pending" className={`chip ${filter === 'pending' ? 'is-active' : ''}`}>
            Pending
          </Link>
          <Link href="/admin/reviews?filter=approved" className={`chip ${filter === 'approved' ? 'is-active' : ''}`}>
            Published
          </Link>
        </div>

        <div className="space-y-4 mt-6">
          {reviews.map((review) => {
            const productHref = `/${review.product.category.slug}/${review.product.slug}`;

            return (
              <article key={review.id} className="card p-6">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className="text-coffee tracking-[0.1em] inline-flex gap-0.5"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            className={`w-3.5 h-3.5 ${value <= review.rating ? 'fill-clay' : 'text-warmgray/30'}`}
                          />
                        ))}
                      </span>
                      <span className="text-sm font-medium">{review.user.fullName}</span>
                      <span className="text-xs text-warmgray/60">
                        {review.user.email} · {formatDate(review.createdAt)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-navy/85">{review.comment}</p>
                    <p className="mt-3 text-xs text-warmgray/60">
                      on{' '}
                      <Link
                        className="underline decoration-beige hover:text-coffee"
                        href={productHref}
                        target="_blank"
                        rel="noopener"
                      >
                        {review.product.name}
                      </Link>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <form action={moderateReviewAction}>
                      <input type="hidden" name="filter" value={filter} />
                      <input type="hidden" name="review_id" value={review.id} />
                      <input type="hidden" name="intent" value={isApproved ? 'unapprove' : 'approve'} />
                      {isApproved ? (
                        <button type="submit" className="btn btn-ghost btn-sm">
                          <EyeOff className="w-4 h-4" /> Unpublish
                        </button>
                      ) : (
                        <button type="submit" className="btn btn-primary btn-sm">
                          <Check className="w-4 h-4" /> Publish
                        </button>
                      )}
                    </form>

                    <ConfirmForm
                      action={moderateReviewAction}
                      confirmMessage="Delete this review for good?"
                    >
                      <input type="hidden" name="filter" value={filter} />
                      <input type="hidden" name="review_id" value={review.id} />
                      <input type="hidden" name="intent" value="delete" />
                      <button
                        type="submit"
                        className="btn btn-ghost btn-sm !px-2 text-coffee"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </ConfirmForm>
                  </div>
                </div>
              </article>
            );
          })}

          {!reviews.length ? (
            <p className="card p-12 text-center text-sm text-warmgray">
              <Inbox className="w-6 h-6 mx-auto mb-3 text-coffee/50" />
              {filter === 'pending' ? 'Nothing waiting — the queue is clear.' : 'No published reviews yet.'}
            </p>
          ) : null}
        </div>
      </main>
    </>
  );
}
