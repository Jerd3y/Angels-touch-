import Link from 'next/link';
import type { Metadata } from 'next';
import { Ban, Lock, LockOpen, Search, UserPlus, UserRound, Users } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { prisma } from '@/lib/prisma';
import { formatDate, money, orderStatusBadge } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/constants';
import { updateCustomerAction } from '@/lib/actions/admin';

export const metadata: Metadata = { title: 'Customers · Admin' };

const DAY = 24 * 60 * 60 * 1000;

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; user_id?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const search = (params.q ?? '').trim();
  const detailId = Number(params.user_id);

  const where = {
    role: 'customer' as const,
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const monthAgo = new Date(Date.now() - 30 * DAY);

  const [customers, total, newThisMonth, blocked, detail, detailOrders] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        orders: {
          select: { total: true, status: true, createdAt: true },
        },
      },
    }),
    prisma.user.count({ where: { role: 'customer' } }),
    prisma.user.count({ where: { role: 'customer', createdAt: { gte: monthAgo } } }),
    prisma.user.count({ where: { role: 'customer', status: 'blocked' } }),
    detailId > 0
      ? prisma.user.findFirst({ where: { id: detailId, role: 'customer' } })
      : Promise.resolve(null),
    detailId > 0
      ? prisma.order.findMany({
          where: { userId: detailId },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: { orderNumber: true, status: true, total: true, createdAt: true },
        })
      : Promise.resolve([]),
  ]);

  const flash =
    params.saved === 'notes'
      ? { tone: 'success' as const, message: 'Customer notes saved.' }
      : params.saved === 'toggle_block'
        ? { tone: 'success' as const, message: 'Customer access updated.' }
        : null;

  return (
    <>
      <AdminPageHeader title="Customers" subtitle="Who buys from Angel’s Touch, and what they have ordered." action={null} />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {flash ? <AdminFlash tone={flash.tone}>{flash.message}</AdminFlash> : null}

        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
              <Users className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{total}</span>
              <span className="block text-xs text-warmgray/60 mt-1">registered customers</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-blush/40 text-coffee shrink-0">
              <UserPlus className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{newThisMonth}</span>
              <span className="block text-xs text-warmgray/60 mt-1">joined in 30 days</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-amber-50 text-amber-700 shrink-0">
              <Ban className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{blocked}</span>
              <span className="block text-xs text-warmgray/60 mt-1">blocked from checkout</span>
            </span>
          </div>
        </div>

        <div className="grid xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 mt-6 items-start">
          <div className="card p-6">
            <form action="/admin/customers" method="get" className="flex flex-wrap gap-3">
              <div className="search-input flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-warmgray/60" />
                <input
                  type="search"
                  name="q"
                  defaultValue={search}
                  placeholder="Name, email or phone"
                  aria-label="Search customers"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Search
              </button>
              {search ? (
                <Link href="/admin/customers" className="btn btn-ghost btn-sm">
                  Clear
                </Link>
              ) : null}
            </form>

            <div className="mt-5 -mx-2 overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-warmgray/60 border-b border-beige/70">
                    <th className="px-2 pb-3 font-medium">Customer</th>
                    <th className="px-2 pb-3 font-medium">Orders</th>
                    <th className="px-2 pb-3 font-medium">Lifetime</th>
                    <th className="px-2 pb-3 font-medium">Joined</th>
                    <th className="px-2 pb-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => {
                    const lifetime = customer.orders
                      .filter((order) => order.status !== 'cancelled')
                      .reduce((sum, order) => sum + Number(order.total), 0);

                    return (
                      <tr key={customer.id} className="border-b border-beige/40 last:border-0">
                        <td className="px-2 py-3">
                          <Link
                            className="font-medium hover:text-coffee transition"
                            href={`/admin/customers?user_id=${customer.id}${search ? `&q=${encodeURIComponent(search)}` : ''}`}
                          >
                            {customer.fullName}
                          </Link>
                          <p className="text-xs text-warmgray/60">
                            {customer.email}
                            {customer.status === 'blocked' ? ' · blocked' : ''}
                          </p>
                        </td>
                        <td className="px-2 py-3">{customer.orders.length}</td>
                        <td className="px-2 py-3">{money(lifetime)}</td>
                        <td className="px-2 py-3 text-xs text-warmgray/60">{formatDate(customer.createdAt)}</td>
                        <td className="px-2 py-3 text-right">
                          <Link
                            href={`/admin/customers?user_id=${customer.id}${search ? `&q=${encodeURIComponent(search)}` : ''}`}
                            className="btn btn-ghost btn-sm"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {!customers.length ? (
              <p className="text-center text-sm text-warmgray py-10">No customers match that search.</p>
            ) : null}
          </div>

          <aside className="space-y-6">
            {!detail ? (
              <p className="card p-10 text-center text-sm text-warmgray">
                <UserRound className="w-6 h-6 mx-auto mb-3 text-coffee/50" />
                Select a customer to see contact details, notes and order history.
              </p>
            ) : (
              <>
                <div className="card p-6">
                  <p className="font-display text-xl">{detail.fullName}</p>
                  <dl className="mt-4 space-y-2.5 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray/60">Email</dt>
                      <dd className="text-right truncate">{detail.email}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray/60">Phone</dt>
                      <dd>{detail.phone ?? '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray/60">Orders</dt>
                      <dd>{detailOrders.length} recent</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray/60">Joined</dt>
                      <dd>{formatDate(detail.createdAt)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-warmgray/60">Status</dt>
                      <dd>
                        {detail.status === 'blocked' ? (
                          <span className="badge bg-blush/40 text-coffee border-blush">Blocked</span>
                        ) : (
                          <span className="badge bg-emerald-50 text-emerald-700 border-emerald-200">Active</span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <form action={updateCustomerAction} className="mt-5 pt-5 border-t border-beige/60">
                    <input type="hidden" name="user_id" value={detail.id} />
                    <input type="hidden" name="intent" value="notes" />
                    <label className="label" htmlFor="notes">
                      Internal notes
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      className="textarea"
                      placeholder="Only staff can see this."
                      defaultValue={detail.adminNotes ?? ''}
                      suppressHydrationWarning
                    />
                    <button type="submit" className="btn btn-outline btn-sm mt-3">
                      Save notes
                    </button>
                  </form>

                  <form action={updateCustomerAction} className="mt-3">
                    <input type="hidden" name="user_id" value={detail.id} />
                    <input type="hidden" name="intent" value="toggle_block" />
                    <button
                      type="submit"
                      className={`btn btn-ghost btn-sm w-full justify-center ${
                        detail.status === 'blocked' ? 'text-coffee' : ''
                      }`}
                    >
                      {detail.status === 'blocked' ? (
                        <>
                          <LockOpen className="w-4 h-4" /> Restore checkout access
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" /> Block from checkout
                        </>
                      )}
                    </button>
                  </form>
                </div>

                <div className="card p-6">
                  <p className="label">Recent orders</p>
                  {detailOrders.length ? (
                    <ul className="mt-3 space-y-3">
                      {detailOrders.map((order) => (
                        <li key={order.orderNumber} className="flex items-center gap-3">
                          <Link
                            className="text-sm font-medium hover:text-coffee transition"
                            href={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                          >
                            {order.orderNumber}
                          </Link>
                          <span className={`badge ${orderStatusBadge(order.status)}`}>
                            {ORDER_STATUSES[order.status]}
                          </span>
                          <span className="ml-auto text-xs text-warmgray/60">{money(order.total)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-warmgray mt-3">No orders yet.</p>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
