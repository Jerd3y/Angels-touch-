'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Boxes,
  Coffee,
  ExternalLink,
  Flame,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  ShoppingBag,
  Star,
  Users,
  X,
} from 'lucide-react';
import { logoutAction } from '@/lib/actions/auth';

const MAIN_LINKS = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard, exact: true },
  { href: '/admin/orders', label: 'Orders', Icon: ShoppingBag },
  { href: '/admin/products', label: 'Products', Icon: Package },
  { href: '/admin/inventory', label: 'Inventory', Icon: Boxes },
  { href: '/admin/customers', label: 'Customers', Icon: Users },
  { href: '/admin/reviews', label: 'Reviews', Icon: Star },
  { href: '/admin/messages', label: 'Messages', Icon: Mail },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  pathname,
  name,
  email,
  onNavigate,
}: {
  pathname: string;
  name: string;
  email: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-6 py-5 border-b border-ivory/10">
        <Link href="/admin" className="flex items-center gap-2.5" onClick={onNavigate}>
          <span className="grid place-items-center w-9 h-9 rounded-full bg-ivory text-coffee">
            <Flame className="w-4 h-4" />
          </span>
          <span>
            <span className="block font-display text-[1.05rem] leading-none">Angel&rsquo;s Touch</span>
            <span className="block text-[9px] tracking-[0.3em] uppercase text-ivory/50 mt-1">Admin panel</span>
          </span>
        </Link>
        {onNavigate ? (
          <button type="button" className="icon-btn !text-ivory/70 lg:hidden" onClick={onNavigate} aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        ) : null}
      </div>

      <nav className="px-4 py-5 space-y-1 overflow-y-auto">
        {MAIN_LINKS.map(({ href, label, Icon, exact }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`side-link ${isActive(pathname, href, exact) ? 'is-active' : ''}`}
          >
            <Icon className="w-[18px] h-[18px]" />
            <span>{label}</span>
          </Link>
        ))}

        <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/40 px-3 pt-6 pb-2">Storefront</p>
        <Link href="/candles" className="side-link" onClick={onNavigate}>
          <Flame className="w-[18px] h-[18px]" />
          <span>Scented candles</span>
        </Link>
        <Link href="/mugs" className="side-link" onClick={onNavigate}>
          <Coffee className="w-[18px] h-[18px]" />
          <span>Ceramic mugs</span>
        </Link>
        <Link href="/" className="side-link" onClick={onNavigate}>
          <ExternalLink className="w-[18px] h-[18px]" />
          <span>View website</span>
        </Link>
      </nav>

      <div className="mt-auto px-4 pb-6">
        <div className="rounded-xl bg-ivory/5 p-4">
          <p className="text-[10px] uppercase tracking-[0.2em] text-ivory/40">Signed in</p>
          <p className="text-sm mt-2 truncate">{name}</p>
          <p className="text-[11px] text-ivory/50 truncate">{email}</p>
          <form action={logoutAction} className="mt-3">
            <button type="submit" className="btn btn-sm w-full !bg-ivory/10 !text-ivory hover:!bg-ivory/20">
              <LogOut className="w-3.5 h-3.5" /> Log out
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

export function AdminSidebar({ name, email }: { name: string; email: string }) {
  const pathname = usePathname() || '/admin';
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((value) => !value);
    window.addEventListener('admin-menu-toggle', toggle);
    return () => window.removeEventListener('admin-menu-toggle', toggle);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <aside className="admin-side hidden lg:flex lg:flex-col lg:min-h-screen lg:sticky lg:top-0">
        <SidebarContent pathname={pathname} name={name} email={email} />
      </aside>

      {open ? (
        <div className="lg:hidden">
          <button
            type="button"
            className="fixed inset-0 z-40 bg-navy/50"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="admin-side fixed inset-y-0 left-0 z-50 flex w-[16.5rem] flex-col">
            <SidebarContent pathname={pathname} name={name} email={email} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}
    </>
  );
}

export function AdminMenuButton() {
  return (
    <button
      type="button"
      className="icon-btn lg:hidden"
      aria-label="Open admin menu"
      onClick={() => window.dispatchEvent(new Event('admin-menu-toggle'))}
    >
      <Menu className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
