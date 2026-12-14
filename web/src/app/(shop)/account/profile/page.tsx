import Link from 'next/link';
import { ChevronRight, Flame, Package, PackageOpen } from 'lucide-react';
import type { Metadata } from 'next';
import { AccountNav } from '@/components/account/AccountNav';
import { ProfileForms } from '@/components/account/ProfileForms';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/session';
import { formatDate, money, orderStatusBadge } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/constants';

export const metadata: Metadata = { title: 'My account' };

export default async function AccountProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser();
  const { tab: tabParam } = await searchParams;
  const activeTab = tabParam === 'profile' ? 'profile' : 'overview';

  const [stats, recentOrders] = await Promise.all([
    prisma.order.aggregate({
      where: { userId: user.id },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 3,
      select: { id: true, orderNumber: true, status: true, total: true, createdAt: true },
    }),
  ]);

  const spentAggregate = await prisma.order.aggregate({
    where: { userId: user.id, status: { notIn: ['cancelled', 'pending'] } },
    _sum: { total: true },
  });

  const orderCount = stats._count._all;
  const spent = Number(spentAggregate._sum.total ?? 0);
  const warmGlow = spent >= 5000;

  const chipClass = (active: boolean) =>
    `chip ${active ? 'is-active' : ''}`;

  return (
    <section className="shell pt-10 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">My account</p>
          <h1 className="font-display text-3xl sm:text-4xl mt-3">Hello, {user.fullName}</h1>
          <p className="lede mt-3">
            Member since {formatDate(user.createdAt)}. Manage your details, orders and reviews.
          </p>
        </div>
        <Link href="/candles" className="btn btn-primary btn-sm">
          <Flame className="w-4 h-4" /> Shop candles
        </Link>
      </div>

      <div className="grid sm:grid-cols-3 gap-5 mt-10">
        <div className="card p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Orders placed</p>
          <p className="font-display text-3xl mt-3">{orderCount}</p>
        </div>
        <div className="card p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Total spent</p>
          <p className="font-display text-3xl mt-3">{money(spent)}</p>
        </div>
        <div className="card p-6">
          <p className="text-[11px] uppercase tracking-[0.18em] text-coffee">Reward tier</p>
          <p className="font-display text-2xl mt-3">{warmGlow ? 'Warm Glow' : 'First Light'}</p>
          <p className="text-xs text-warmgray/60 mt-1">
            {warmGlow
              ? 'Thank you for returning.'
              : `Spend ${money(Math.max(0, 5000 - spent))} more to reach Warm Glow.`}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 mt-10 items-start">
        <div className="lg:col-span-8">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-beige/70">
              <h2 className="font-display text-lg">Recent orders</h2>
              <Link href="/account/orders" className="text-xs text-coffee hover:underline">
                View all
              </Link>
            </div>

            {!recentOrders.length ? (
              <div className="p-10 text-center">
                <span className="mx-auto grid place-items-center w-14 h-14 rounded-full bg-ivory text-coffee">
                  <PackageOpen className="w-6 h-6" />
                </span>
                <p className="font-display text-lg mt-5">No orders yet</p>
                <p className="text-sm text-warmgray mt-2">
                  When you place an order it will appear here with its delivery status.
                </p>
                <div className="flex flex-wrap justify-center gap-3 mt-7">
                  <Link href="/candles" className="btn btn-primary btn-sm">Scented candles</Link>
                  <Link href="/mugs" className="btn btn-outline btn-sm">Ceramic mugs</Link>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-beige/60">
                {recentOrders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="flex flex-wrap items-center gap-4 px-6 py-5 hover:bg-ivory/50 transition"
                    >
                      <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
                        <Package className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{order.orderNumber}</span>
                        <span className="block text-xs text-warmgray/60">{formatDate(order.createdAt, true)}</span>
                      </span>
                      <span className={`badge ml-auto ${orderStatusBadge(order.status)}`}>
                        {ORDER_STATUSES[order.status]}
                      </span>
                      <span className="text-sm font-medium w-24 text-right">{money(order.total)}</span>
                      <ChevronRight className="w-4 h-4 text-beige" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-8">
            <div className="flex gap-2" role="tablist" aria-label="Account settings">
              <Link href="/account/profile?tab=overview" className={chipClass(activeTab === 'overview')}>
                Overview
              </Link>
              <Link href="/account/profile?tab=profile" className={chipClass(activeTab === 'profile')}>
                Details &amp; password
              </Link>
            </div>

            {activeTab === 'profile' ? (
              <ProfileForms fullName={user.fullName} email={user.email} phone={user.phone ?? ''} />
            ) : null}
          </div>
        </div>

        <AccountNav isAdmin={user.role === 'admin'} />
      </div>
    </section>
  );
}
