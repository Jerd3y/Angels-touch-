import Link from 'next/link';
import {
  Clock,
  LogOut,
  MessageSquare,
  Package,
  Truck,
  UserRound,
} from 'lucide-react';
import { logoutAction } from '@/lib/actions/auth';

export function AccountNav({ isAdmin }: { isAdmin: boolean }) {
  const links = [
    { href: '/account/profile', label: 'Profile settings', Icon: UserRound },
    { href: '/account/orders', label: 'My orders', Icon: Package },
    { href: '/account/orders?status=pending', label: 'Awaiting confirmation', Icon: Clock },
    { href: '/account/orders?status=shipped', label: 'On the way', Icon: Truck },
  ];

  return (
    <aside className="lg:col-span-4 space-y-6">
      <div className="card p-6">
        <h2 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Account</h2>
        <ul className="mt-4 space-y-1">
          {links.map(({ href, label, Icon }) => (
            <li key={label}>
              <Link href={href} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm hover:bg-ivory transition">
                <Icon className="w-4 h-4 text-coffee" /> {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {isAdmin ? (
        <div className="card p-6">
          <h2 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Staff</h2>
          <p className="text-sm text-warmgray mt-3">You are signed in with an administrator account.</p>
          <Link href="/admin" className="btn btn-primary btn-block btn-sm mt-5">
            Open dashboard
          </Link>
        </div>
      ) : null}

      <div className="card p-6">
        <h2 className="text-[11px] uppercase tracking-[0.18em] text-coffee">Need help?</h2>
        <p className="text-sm text-warmgray mt-3">Message us about an order, a custom candle, or a bulk mug set.</p>
        <Link href="/contact" className="btn btn-ghost btn-block btn-sm mt-5">
          <MessageSquare className="w-4 h-4" /> Contact the studio
        </Link>
      </div>

      <form action={logoutAction}>
        <button type="submit" className="btn btn-ghost btn-block btn-sm">
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </form>
    </aside>
  );
}
