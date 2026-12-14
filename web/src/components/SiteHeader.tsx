'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-react';
import { logoutAction } from '@/lib/actions/auth';
import { FREE_DELIVERY_THRESHOLD } from '@/lib/constants';
import { money } from '@/lib/format';

export type HeaderUser = { fullName: string; role: string } | null;

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/candles', label: 'Candles' },
  { href: '/mugs', label: 'Mugs' },
  { href: '/about', label: 'Our Story' },
  { href: '/contact', label: 'Contact' },
];

export function SiteHeader({ user, cartCount }: { user: HeaderUser; cartCount: number }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <header
        className={`sticky top-0 z-50 border-b bg-paper/92 backdrop-blur-md transition-[box-shadow,border-color] duration-300 ${
          scrolled ? 'border-beige/80 shadow-[0_10px_40px_-24px_rgba(32,54,74,0.3)]' : 'border-beige/50'
        }`}
      >
        <div className="shell">
          <div
            className={`flex items-center justify-between gap-4 transition-[height] duration-300 ${
              scrolled ? 'h-[68px] lg:h-[76px]' : 'h-[76px] lg:h-[88px]'
            }`}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="icon-btn lg:hidden -ml-2"
                aria-expanded={mobileOpen}
                aria-controls="mobileMenu"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setMobileOpen((open) => !open)}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link href="/" className="flex items-center gap-3 shrink-0 group" aria-label="Angel's Touch home">
                <span className="grid place-items-center w-10 h-10 rounded-full border border-sage/40 bg-sage-soft text-moss transition-transform duration-300 group-hover:scale-105">
                  <Flame className="w-[18px] h-[18px]" />
                </span>
                <span className="leading-none">
                  <span className="block font-display text-[1.15rem] sm:text-[1.35rem] tracking-tight">
                    Angel&rsquo;s Touch
                  </span>
                  <span className="hidden sm:block text-[8px] tracking-[0.38em] uppercase text-coffee mt-1.5">
                    Every Light Has a Purpose
                  </span>
                </span>
              </Link>
            </div>

            <nav className="hidden lg:flex items-center gap-8 xl:gap-10" aria-label="Primary">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className={`nav-link ${isActive(item.href) ? 'is-active' : ''}`}>
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-0 sm:gap-1">
              <Link href="/search" className="icon-btn" aria-label="Search products">
                <Search className="w-[18px] h-[18px]" />
              </Link>

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-expanded={accountOpen}
                    aria-label="Your account"
                    onClick={() => setAccountOpen((open) => !open)}
                  >
                    <UserRound className="w-[18px] h-[18px]" />
                  </button>
                  {accountOpen ? (
                    <div className="absolute right-0 mt-3 w-60 card p-2 z-50" onClick={() => setAccountOpen(false)}>
                      <div className="px-3 py-2.5 border-b border-beige/70">
                        <p className="text-[10px] uppercase tracking-[0.2em] text-coffee">Signed in as</p>
                        <p className="text-sm font-medium truncate mt-1">{user.fullName}</p>
                      </div>
                      {user.role === 'admin' ? (
                        <Link href="/admin" className="flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm hover:bg-ivory transition">
                          <LayoutDashboard className="w-4 h-4 text-coffee" /> Admin dashboard
                        </Link>
                      ) : null}
                      <Link href="/account/profile" className="flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm hover:bg-ivory transition">
                        <UserRound className="w-4 h-4 text-coffee" /> My profile
                      </Link>
                      <Link href="/account/orders" className="flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm hover:bg-ivory transition">
                        <Package className="w-4 h-4 text-coffee" /> My orders
                      </Link>
                      <form action={logoutAction} className="mt-1 border-t border-beige/70 pt-1">
                        <button
                          type="submit"
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm hover:bg-ivory transition text-left"
                        >
                          <LogOut className="w-4 h-4 text-coffee" /> Log out
                        </button>
                      </form>
                    </div>
                  ) : null}
                </div>
              ) : (
                <Link href="/login" className="icon-btn" aria-label="Log in">
                  <UserRound className="w-[18px] h-[18px]" />
                </Link>
              )}

              <Link href="/cart" className="icon-btn" aria-label={`Shopping cart, ${cartCount} items`}>
                <ShoppingBag className="w-[18px] h-[18px]" />
                {cartCount > 0 ? <span className="cart-count">{cartCount}</span> : null}
              </Link>
            </div>
          </div>
        </div>

        {mobileOpen ? (
          <div id="mobileMenu" className="lg:hidden border-t border-beige/70 bg-paper">
            <nav className="shell py-4 flex flex-col" aria-label="Mobile">
              <Link
                href="/search"
                onClick={() => setMobileOpen(false)}
                className="mb-3 flex items-center gap-2.5 rounded-md border border-beige bg-cream px-3.5 py-3 text-[11px] uppercase tracking-[0.16em] text-warmgray"
              >
                <Search className="w-4 h-4 text-coffee" /> Search candles and mugs
              </Link>
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between py-3.5 border-b border-beige/50 text-[11px] font-semibold tracking-[0.18em] uppercase ${
                    isActive(item.href) ? 'text-coffee' : ''
                  }`}
                >
                  {item.label}
                  <ChevronRight className="w-4 h-4 text-beige" />
                </Link>
              ))}
              <div className="pt-4 flex flex-col gap-2.5">
                {user ? (
                  <>
                    <Link href="/account/profile" onClick={() => setMobileOpen(false)} className="btn btn-ghost btn-sm">
                      My account
                    </Link>
                    <Link href="/account/orders" onClick={() => setMobileOpen(false)} className="btn btn-ghost btn-sm">
                      Order history
                    </Link>
                    {user.role === 'admin' ? (
                      <Link href="/admin" onClick={() => setMobileOpen(false)} className="btn btn-ghost btn-sm">
                        Admin dashboard
                      </Link>
                    ) : null}
                    <form action={logoutAction}>
                      <button type="submit" className="btn btn-outline btn-sm btn-block">
                        Log out
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <Link href="/login" onClick={() => setMobileOpen(false)} className="btn btn-primary btn-sm">
                      Log in
                    </Link>
                    <Link href="/register" onClick={() => setMobileOpen(false)} className="btn btn-outline btn-sm">
                      Create account
                    </Link>
                  </>
                )}
              </div>
              <p className="mt-5 text-center text-[9px] uppercase tracking-[0.28em] text-coffee">
                Free delivery over {money(FREE_DELIVERY_THRESHOLD)}
              </p>
            </nav>
          </div>
        ) : null}
    </header>
  );
}
