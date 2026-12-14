import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, PackageOpen, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { formatDate, money, orderStatusBadge, productImageUrl } from '@/lib/format';
import { ORDER_STATUSES, type OrderStatusKey } from '@/lib/constants';

export const metadata: Metadata = { title: 'My orders' };

const PER_PAGE = 8;

export default async function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const user = await requireUser('/account/orders');
  const params = await searchParams;

  const statusFilter =
    params.status && Object.prototype.hasOwnProperty.call(ORDER_STATUSES, params.status)
      ? (params.status as OrderStatusKey)
      : '';

  const where = { userId: user.id, ...(statusFilter ? { status: statusFilter } : {}) };

  const total = await prisma.order.count({ where });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, Number(params.page) || 1), pages);

  const [orders, grouped] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { items: { orderBy: { id: 'asc' } } },
    }),
    prisma.order.groupBy({
      by: ['status'],
      where: { userId: user.id },
      _count: { _all: true },
    }),
  ]);

  const byStatus: Record<string, number> = {};
  for (const row of grouped) byStatus[row.status] = row._count._all;
  const allCount = grouped.reduce((sum, row) => sum + row._count._all, 0);

  const pageUrl = (target: number) => {
    const search = new URLSearchParams();
    if (statusFilter) search.set('status', statusFilter);
    if (target > 1) search.set('page', String(target));
    const query = search.toString();
    return `/account/orders${query ? `?${query}` : ''}`;
  };

  return (
    <section className="shell pt-10 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">My account</p>
          <h1 className="font-display text-3xl sm:text-4xl mt-3">Your orders</h1>
          <p className="lede mt-3">Every candle and mug you have ordered, with live delivery status.</p>
        </div>
        <Link href="/account/profile" className="btn btn-ghost btn-sm">
          <UserRound className="w-4 h-4" /> Profile
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mt-9">
        <Link href="/account/orders" className={`chip ${statusFilter === '' ? 'is-active' : ''}`}>
          All <span className="ml-1 opacity-60">{allCount}</span>
        </Link>
        {(Object.entries(ORDER_STATUSES) as [OrderStatusKey, string][]).map(([key, label]) =>
          byStatus[key] ? (
            <Link
              key={key}
              href={`/account/orders?status=${key}`}
              className={`chip ${statusFilter === key ? 'is-active' : ''}`}
            >
              {label} <span className="ml-1 opacity-60">{byStatus[key]}</span>
            </Link>
          ) : null,
        )}
      </div>

      {!orders.length ? (
        <div className="card p-12 text-center mt-10">
          <span className="mx-auto grid place-items-center w-16 h-16 rounded-full bg-ivory text-coffee">
            <PackageOpen className="w-6 h-6" />
          </span>
          <h2 className="font-display text-xl mt-6">
            {statusFilter ? `No ${ORDER_STATUSES[statusFilter].toLowerCase()} orders` : 'No orders yet'}
          </h2>
          <p className="text-sm text-warmgray mt-3 max-w-sm mx-auto">
            {statusFilter
              ? 'Try another status, or view all of your orders.'
              : 'Your first order will appear here the moment you check out.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            {statusFilter ? (
              <Link href="/account/orders" className="btn btn-outline btn-sm">
                View all orders
              </Link>
            ) : null}
            <Link href="/candles" className="btn btn-primary btn-sm">Shop candles</Link>
            <Link href="/mugs" className="btn btn-outline btn-sm">Shop mugs</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4 mt-10">
          {orders.map((order) => {
            const thumb = order.items[0];
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <article key={order.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center gap-4 px-6 py-5 border-b border-beige/70 bg-ivory/40">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Order</p>
                    <p className="text-sm font-medium mt-1">{order.orderNumber}</p>
                  </div>
                  <div className="sm:ml-6">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Placed</p>
                    <p className="text-sm mt-1">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="sm:ml-6">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Items</p>
                    <p className="text-sm mt-1">{itemCount}</p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Total</p>
                    <p className="font-display text-lg mt-0.5">{money(order.total)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 px-6 py-5">
                  {thumb?.image ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={productImageUrl(thumb.image)}
                        alt={thumb.productName}
                        className="w-16 h-16 rounded-xl border border-beige/70 bg-white object-contain p-1.5"
                        loading="lazy"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {thumb.productName}
                          {thumb.variantLabel ? ` · ${thumb.variantLabel}` : ''}
                        </p>
                        <p className="text-xs text-warmgray/60 mt-0.5">
                          and {Math.max(0, itemCount - 1)} more
                        </p>
                      </div>
                    </>
                  ) : null}

                  <span className={`badge ${orderStatusBadge(order.status)} ml-auto`}>
                    {ORDER_STATUSES[order.status]}
                  </span>

                  <Link
                    href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                    className="btn btn-outline btn-sm"
                  >
                    {order.status === 'delivered' ? 'View details' : 'Track order'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pages > 1 ? (
        <nav className="flex flex-wrap items-center justify-center gap-2 mt-12" aria-label="Pagination">
          <Link
            href={pageUrl(Math.max(1, page - 1))}
            className={`btn btn-ghost btn-sm ${page === 1 ? 'pointer-events-none opacity-40' : ''}`}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </Link>
          {Array.from({ length: pages }, (_, index) => index + 1).map((target) => (
            <Link
              key={target}
              href={pageUrl(target)}
              className={`btn btn-sm w-10 !px-0 ${target === page ? 'btn-primary' : 'btn-ghost'}`}
              aria-current={target === page ? 'page' : undefined}
            >
              {target}
            </Link>
          ))}
          <Link
            href={pageUrl(Math.min(pages, page + 1))}
            className={`btn btn-ghost btn-sm ${page === pages ? 'pointer-events-none opacity-40' : ''}`}
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </Link>
        </nav>
      ) : null}
    </section>
  );
}
