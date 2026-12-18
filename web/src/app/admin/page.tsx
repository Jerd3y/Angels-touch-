import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BellRing,
  Mail,
  Package,
  ShoppingBag,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { requireAdmin } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import { money, orderStatusBadge, productImageUrl, stockLabel } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/constants';

export const metadata: Metadata = { title: 'Dashboard · Admin' };

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const since = new Date();
  since.setDate(since.getDate() - 13);
  const sinceStart = startOfDay(since);
  const todayStart = startOfDay(new Date());

  const [
    categories,
    activeProducts,
    categoryCounts,
    ordersTotal,
    pendingCount,
    paidAggregate,
    todayOrders,
    customerCount,
    reviewQueue,
    unreadMessages,
    recentOrders,
    statusGroups,
    lowStockRaw,
    soldItems,
    splitGroups,
  ] = await Promise.all([
    prisma.category.findMany({ orderBy: { id: 'asc' } }),
    prisma.product.count({ where: { status: 'active' } }),
    prisma.product.groupBy({ by: ['categoryId'], where: { status: 'active' }, _count: { _all: true } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'pending' } }),
    prisma.order.aggregate({
      where: { status: { notIn: ['cancelled', 'pending'] } },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.user.count({ where: { role: 'customer' } }),
    prisma.review.count({ where: { isApproved: false } }),
    prisma.contactMessage.count({ where: { isRead: false } }),
    prisma.order.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 8,
      include: { user: { select: { fullName: true } } },
    }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.product.findMany({
      where: { status: 'active' },
      select: {
        id: true,
        name: true,
        image: true,
        stock: true,
        category: { select: { slug: true } },
        variants: { select: { stock: true } },
      },
    }),
    prisma.orderItem.findMany({
      where: { order: { status: { not: 'cancelled' } } },
      select: {
        productName: true,
        quantity: true,
        subtotal: true,
        product: { select: { category: { select: { slug: true } } } },
      },
    }),
    prisma.orderItem.groupBy({ by: ['categoryName'], _count: { _all: true } }),
  ]);

  const revenue = Number(paidAggregate._sum.total ?? 0);
  const paidOrders = paidAggregate._count._all;

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const countBySlug: Record<string, number> = {};
  for (const row of categoryCounts) {
    const slug = categoryById.get(row.categoryId)?.slug;
    if (slug) countBySlug[slug] = row._count._all;
  }

  const lowStock = lowStockRaw
    .map((product) => ({
      ...product,
      available: product.variants.length
        ? product.variants.reduce((sum, variant) => sum + variant.stock, 0)
        : product.stock,
    }))
    .filter((product) => product.available <= 5)
    .sort((a, b) => a.available - b.available)
    .slice(0, 8);

  const topMap = new Map<string, { name: string; category: string; pieces: number; revenue: number }>();
  for (const item of soldItems) {
    const key = item.productName;
    const entry = topMap.get(key) ?? {
      name: item.productName,
      category: item.product?.category?.slug ?? '',
      pieces: 0,
      revenue: 0,
    };
    entry.pieces += item.quantity;
    entry.revenue += Number(item.subtotal);
    topMap.set(key, entry);
  }
  const topProducts = [...topMap.values()].sort((a, b) => b.pieces - a.pieces || b.revenue - a.revenue).slice(0, 5);

  const statusCounts: Record<string, number> = {};
  for (const row of statusGroups) statusCounts[row.status] = row._count._all;

  const splitTotal = splitGroups.reduce((sum, row) => sum + row._count._all, 0) || 1;
  const split = splitGroups
    .filter((row) => row.categoryName)
    .map((row) => ({
      name: row.categoryName as string,
      items: row._count._all,
      share: Math.round((row._count._all * 100) / splitTotal),
    }));

  const salesStmtRows = await prisma.order.findMany({
    where: {
      status: { notIn: ['cancelled', 'pending'] },
      createdAt: { gte: sinceStart },
    },
    select: { createdAt: true, total: true },
  });
  const salesByDay = new Map<string, number>();
  for (const order of salesStmtRows) {
    const key = dayKey(order.createdAt);
    salesByDay.set(key, (salesByDay.get(key) ?? 0) + Number(order.total));
  }
  const daily = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(todayStart.getTime() - (13 - index) * DAY);
    const key = dayKey(date);
    return { date, key, total: salesByDay.get(key) ?? 0 };
  });
  const maxDaily = Math.max(0, ...daily.map((day) => day.total));
  const daysWithSales = daily.filter((day) => day.total > 0).length;

  const tiles = [
    { label: 'Total sales', value: money(revenue), hint: 'Handed over to the studio', Icon: Wallet },
    { label: 'Orders', value: String(ordersTotal), hint: `${pendingCount} awaiting confirmation`, Icon: ShoppingBag },
    {
      label: 'Products',
      value: String(activeProducts),
      hint: `${countBySlug.candles ?? 0} candles · ${countBySlug.mugs ?? 0} mugs`,
      Icon: Package,
    },
    { label: 'Customers', value: String(customerCount), hint: `${todayOrders} order(s) today`, Icon: Users },
  ];

  return (
    <>
      <AdminPageHeader title="Dashboard" subtitle="Sales, stock and orders at a glance." />

      <main className="px-5 sm:px-8 py-7 pb-16">
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {tiles.map(({ label, value, hint, Icon }) => (
            <div key={label} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">{label}</p>
                <span className="grid place-items-center w-9 h-9 rounded-full bg-ivory text-coffee">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="font-display text-3xl mt-4 leading-none">{value}</p>
              <p className="text-xs text-warmgray/60 mt-2.5">{hint}</p>
            </div>
          ))}
        </div>

        {pendingCount > 0 || reviewQueue > 0 || unreadMessages > 0 ? (
          <div className="grid sm:grid-cols-3 gap-4 mt-6">
            {pendingCount > 0 ? (
              <Link
                href="/admin/orders?status=pending"
                className="card p-5 flex items-center gap-4 hover:border-coffee transition"
              >
                <span className="grid place-items-center w-11 h-11 rounded-full bg-beige/60 text-coffee shrink-0">
                  <BellRing className="w-5 h-5" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{pendingCount} order(s) to confirm</span>
                  <span className="block text-xs text-warmgray/60 mt-0.5">Call the customer, then confirm</span>
                </span>
                <ArrowRight className="w-4 h-4 text-beige ml-auto" />
              </Link>
            ) : null}
            {reviewQueue > 0 ? (
              <Link
                href="/admin/reviews?filter=pending"
                className="card p-5 flex items-center gap-4 hover:border-coffee transition"
              >
                <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
                  <Star className="w-5 h-5" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{reviewQueue} review(s) to moderate</span>
                  <span className="block text-xs text-warmgray/60 mt-0.5">Approve before they appear</span>
                </span>
                <ArrowRight className="w-4 h-4 text-beige ml-auto" />
              </Link>
            ) : null}
            {unreadMessages > 0 ? (
              <Link href="/admin/messages" className="card p-5 flex items-center gap-4 hover:border-coffee transition">
                <span className="grid place-items-center w-11 h-11 rounded-full bg-blush/40 text-coffee shrink-0">
                  <Mail className="w-5 h-5" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{unreadMessages} unread message(s)</span>
                  <span className="block text-xs text-warmgray/60 mt-0.5">From the contact form</span>
                </span>
                <ArrowRight className="w-4 h-4 text-beige ml-auto" />
              </Link>
            ) : null}
          </div>
        ) : null}

        <div className="grid xl:grid-cols-12 gap-6 mt-6 items-start">
          <div className="xl:col-span-7 card p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-lg">Sales, last 14 days</h2>
              <span className="badge bg-ivory text-coffee border-beige ml-auto">GCash and cash on delivery</span>
            </div>

            {daysWithSales === 0 ? (
              <p className="text-sm text-warmgray mt-6">
                No completed orders yet. Sales will appear here once an order moves past <em>pending</em>.
              </p>
            ) : (
              <>
                <div className="flex items-end gap-2 sm:gap-3 h-52 mt-7">
                  {daily.map(({ date, total }) => {
                    const height = maxDaily > 0 ? Math.max(3, Math.round((total / maxDaily) * 100)) : 3;
                    return (
                      <div key={date.toISOString()} className="flex-1 flex flex-col items-center gap-2 group">
                        <span className="text-[10px] text-warmgray/60 opacity-0 group-hover:opacity-100 transition">
                          {total > 0 ? money(total) : ''}
                        </span>
                        <span
                          className="w-full rounded-t-md bg-coffee/25 group-hover:bg-coffee/50 transition"
                          style={{ height: `${height}%` }}
                        />
                        <span className="hidden text-[9px] uppercase tracking-wide text-warmgray/60 sm:block">
                          {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-warmgray/60 mt-5">
                  Peak {money(maxDaily)} · {daysWithSales} day(s) with sales
                </p>
              </>
            )}
          </div>

          <div className="xl:col-span-5 card p-6">
            <h2 className="font-display text-lg">Orders by status</h2>
            <ul className="mt-5 space-y-3.5">
              {(Object.entries(ORDER_STATUSES) as [string, string][]).map(([key, label]) => {
                const count = statusCounts[key] ?? 0;
                const share = ordersTotal > 0 ? Math.round((count * 100) / ordersTotal) : 0;
                return (
                  <li key={key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className={`badge ${orderStatusBadge(key)} !px-2.5 !py-0.5 text-[10px]`}>{label}</span>
                      <span className="text-warmgray/60 text-xs">
                        {count} · {share}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-ivory mt-2 overflow-hidden">
                      <div className="h-full rounded-full bg-coffee/70" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>

            {split.length ? (
              <div className="mt-7 pt-6 border-t border-beige/70">
                <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Items sold by collection</p>
                {split.map((row) => (
                  <div key={row.name} className="mt-4">
                    <div className="flex justify-between text-xs">
                      <span>{row.name}</span>
                      <span className="text-warmgray/60">
                        {row.items} item(s) · {row.share}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-ivory mt-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.name.toLowerCase().includes('candle') ? 'bg-blush' : 'bg-navy'}`}
                        style={{ width: `${row.share}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid xl:grid-cols-12 gap-6 mt-6 items-start">
          <div className="xl:col-span-8 card overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-beige/70">
              <h2 className="font-display text-lg">Recent orders</h2>
              <Link href="/admin/orders" className="text-xs text-coffee hover:underline">
                Manage all
              </Link>
            </div>

            {!recentOrders.length ? (
              <p className="p-10 text-center text-sm text-warmgray">
                No orders yet. They will appear here as soon as a customer checks out.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-warmgray/60 border-b border-beige/60">
                      <th className="px-6 py-3 font-medium">Order</th>
                      <th className="px-6 py-3 font-medium">Customer</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                      <th className="px-6 py-3 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-beige/50">
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-ivory/40 transition">
                        <td className="px-6 py-4">
                          <Link
                            href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                            className="font-medium hover:text-coffee transition"
                          >
                            {order.orderNumber}
                          </Link>
                          <span className="block text-xs text-warmgray/60">
                            {order.createdAt.toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-warmgray">{order.user?.fullName ?? order.fullName}</td>
                        <td className="px-6 py-4">
                          <span className={`badge ${orderStatusBadge(order.status)}`}>
                            {ORDER_STATUSES[order.status]}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right font-medium">{money(order.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="xl:col-span-4 space-y-6">
            <div className="card p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg">Low stock</h2>
                <Link href="/admin/inventory" className="text-xs text-coffee hover:underline">
                  Inventory
                </Link>
              </div>

              {!lowStock.length ? (
                <p className="text-sm text-warmgray mt-5">Every product is comfortably in stock.</p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {lowStock.map((item) => {
                    const label = stockLabel(item.available);
                    return (
                      <li key={item.id} className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={productImageUrl(item.image)}
                          alt=""
                          className="w-11 h-11 rounded-lg border border-beige/70 bg-white object-contain p-1"
                          loading="lazy"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm truncate">{item.name}</span>
                          <span className="block text-[11px] text-warmgray/60 capitalize">{item.category.slug}</span>
                        </span>
                        <span className={`badge ${label.className}`}>{item.available} left</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="card p-6">
              <h2 className="font-display text-lg">Best sellers</h2>
              {!topProducts.length ? (
                <p className="text-sm text-warmgray mt-5">No sales recorded yet.</p>
              ) : (
                <ul className="mt-5 space-y-3.5">
                  {topProducts.map((item) => (
                    <li key={item.name} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate">{item.name}</span>
                        <span className="block text-[11px] text-warmgray/60 capitalize">{item.category}</span>
                      </span>
                      <span className="text-xs text-warmgray/60 shrink-0">
                        {item.pieces} pcs · {money(item.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <p className="text-[11px] text-warmgray/60 mt-8">
          {paidOrders} completed order(s) counted toward total sales. Pending and cancelled orders are excluded.
        </p>
      </main>
    </>
  );
}
