import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { prisma } from '@/lib/prisma';
import { formatDate, money, orderStatusBadge, paymentLabel, paymentStatusBadge, paymentStatusLabel } from '@/lib/format';
import { ORDER_STATUSES, type OrderStatusKey } from '@/lib/constants';

export const metadata: Metadata = { title: 'Orders · Admin' };

const PER_PAGE = 12;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; notice?: string }>;
}) {
  const params = await searchParams;

  const status: OrderStatusKey | '' =
    params.status && Object.prototype.hasOwnProperty.call(ORDER_STATUSES, params.status)
      ? (params.status as OrderStatusKey)
      : '';
  const query = (params.q ?? '').trim();

  const where = {
    ...(status ? { status } : {}),
    ...(query
      ? {
          OR: [
            { orderNumber: { contains: query, mode: 'insensitive' as const } },
            { fullName: { contains: query, mode: 'insensitive' as const } },
            { email: { contains: query, mode: 'insensitive' as const } },
            { phone: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [matching, revenueAgg, pendingAgg, statusGroups] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { _count: { select: { items: true } } },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: 'paid' },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: { in: ['awaiting_payment', 'awaiting_verification'] } },
      _sum: { total: true },
    }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const sorted = [...matching].sort((a, b) => {
    const aPending = a.status === 'pending' ? 1 : 0;
    const bPending = b.status === 'pending' ? 1 : 0;
    if (aPending !== bPending) return bPending - aPending;
    return b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;
  });

  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, Number(params.page) || 1), pages);
  const orders = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const statusCounts: Record<string, number> = {};
  for (const row of statusGroups) statusCounts[row.status] = row._count._all;

  const pageUrl = (target: number) => {
    const search = new URLSearchParams();
    if (status) search.set('status', status);
    if (query) search.set('q', query);
    if (target > 1) search.set('page', String(target));
    const suffix = search.toString();
    return `/admin/orders${suffix ? `?${suffix}` : ''}`;
  };

  return (
    <>
      <AdminPageHeader title="Orders" subtitle="Paid online with GCash or collected on delivery." />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {params.notice === 'missing' ? <AdminFlash tone="error">That order no longer exists.</AdminFlash> : null}

        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card p-5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Orders shown</p>
            <p className="font-display text-2xl mt-2">{total}</p>
          </div>
          <div className="card p-5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Payments received</p>
            <p className="font-display text-2xl mt-2">{money(revenueAgg._sum.total ?? 0)}</p>
          </div>
          <div className="card p-5">
            <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Awaiting payment</p>
            <p className="font-display text-2xl mt-2">{money(pendingAgg._sum.total ?? 0)}</p>
          </div>
        </div>

        <form action="/admin/orders" method="get" className="card p-4 mt-6 flex flex-wrap gap-3 items-center">
          <div className="search-input flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-warmgray/60" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Order number, name, email or phone"
              aria-label="Search orders"
            />
          </div>
          <label className="sr-only" htmlFor="status">
            Filter by status
          </label>
          <select id="status" name="status" className="select !w-auto" defaultValue={status}>
            <option value="">All statuses</option>
            {(Object.entries(ORDER_STATUSES) as [string, string][]).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
                {statusCounts[key] ? ` (${statusCounts[key]})` : ''}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-outline btn-sm">
            Filter
          </button>
          {status || query ? (
            <Link href="/admin/orders" className="btn btn-ghost btn-sm">
              Clear
            </Link>
          ) : null}
        </form>

        <div className="card overflow-hidden mt-6">
          {!orders.length ? (
            <p className="p-12 text-center text-sm text-warmgray">No orders match this view.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-warmgray/60 border-b border-beige/60">
                    <th className="px-5 py-3 font-medium">Order</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Items</th>
                    <th className="px-5 py-3 font-medium">Payment</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Total</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/50">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-ivory/40 transition">
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="font-medium">{order.orderNumber}</span>
                        <span className="block text-xs text-warmgray/60">{formatDate(order.createdAt, true)}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="block">{order.fullName}</span>
                        <span className="block text-xs text-warmgray/60">{order.phone}</span>
                      </td>
                      <td className="px-5 py-4 text-warmgray">{order._count.items}</td>
                      <td className="px-5 py-4">
                        <span className="block text-warmgray">{paymentLabel(order.paymentMethod)}</span>
                        <span className={`badge mt-1 ${paymentStatusBadge(order.paymentStatus)} !px-2 !py-0.5 text-[9px]`}>
                          {paymentStatusLabel(order.paymentStatus)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`badge ${orderStatusBadge(order.status)}`}>
                          {ORDER_STATUSES[order.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-medium whitespace-nowrap">{money(order.total)}</td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                          className="btn btn-ghost btn-sm"
                        >
                          Manage <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pages > 1 ? (
          <nav className="flex flex-wrap items-center justify-center gap-2 mt-8" aria-label="Pagination">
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
      </main>
    </>
  );
}
