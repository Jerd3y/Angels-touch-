import Link from 'next/link';
import { Banknote, Clock, Instagram, Facebook, Mail, MapPin, Phone, Send } from 'lucide-react';
import { subscribeNewsletterAction } from '@/lib/actions/public';
import { SubmitButton } from './SubmitButton';
import { FREE_DELIVERY_THRESHOLD, SITE_TAGLINE, STORE_HOURS } from '@/lib/constants';
import { money } from '@/lib/format';

export function SiteFooter() {
  const year = new Date().getFullYear();
  const socials = [
    { href: 'https://www.instagram.com/angelstouchartisan/', name: 'Instagram', label: 'Angels Touch Artisan Candle', Icon: Instagram },
    { href: 'https://www.facebook.com/Angelstouchartisancandle', name: 'Facebook', label: 'Angels Touch Artisan Candle', Icon: Facebook },
  ];

  return (
    <>
      <section className="shell pb-16 lg:pb-20" id="newsletter">
        <div className="relative overflow-hidden rounded-xl border border-beige/80 bg-sage-soft reveal">
          <div className="pointer-events-none absolute -right-28 -top-32 w-96 h-96 rounded-full bg-sage/15" aria-hidden />
          <div className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-blush/25" aria-hidden />

          <div className="relative grid gap-10 p-8 sm:p-10 lg:grid-cols-2 lg:gap-16 lg:p-14 items-center">
            <div>
              <p className="eyebrow">The slow letter</p>
              <h2 className="font-display text-3xl sm:text-[2.4rem] mt-4 leading-tight">
                First pour,
                <em className="italic text-moss"> first word.</em>
              </h2>
              <p className="lede mt-4 max-w-md">
                New scents, fresh glazes and small-batch restocks — one quiet letter at a time. No noise, no daily
                blasts, unsubscribe whenever you like.
              </p>
            </div>

            <form action={subscribeNewsletterAction} className="w-full max-w-md lg:justify-self-end">
              <input type="hidden" name="redirect_to" value="/" />
              <label htmlFor="newsletter-email" className="label">
                Email address
              </label>
              {/* Browser extensions (autofill/typing helpers) inject attributes and nodes into these
                  fields before hydration, so let React skip the server/client diff here. */}
              <div className="flex flex-col sm:flex-row gap-2.5" suppressHydrationWarning>
                <input
                  id="newsletter-email"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  className="input flex-1 !bg-cream"
                  placeholder="you@example.com"
                  suppressHydrationWarning
                />
                <SubmitButton className="btn btn-primary shrink-0" pendingLabel="Subscribing…">
                  <Send className="w-3.5 h-3.5" /> Subscribe
                </SubmitButton>
              </div>
              <p className="hint">Occasional emails only. Complimentary delivery over {money(FREE_DELIVERY_THRESHOLD)}.</p>
            </form>
          </div>
        </div>
      </section>

      <footer className="bg-[#F7F3EF] text-[#4A3426]">
        <div className="shell py-16 lg:py-20">
          <div className="grid gap-12 lg:gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Link href="/" className="inline-flex flex-col items-start gap-2" aria-label="Angel's Touch home">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logo.svg" alt="Angel's Touch" className="h-12 w-auto" />
                <span className="block text-xs tracking-[0.18em] text-[#996836]">Every light has a purpose.</span>
              </Link>
              <p className="text-sm leading-[1.9] text-[#4A3426] mt-6 max-w-sm">
                Hand-poured scented candles and hand-glazed ceramic mugs, made in small batches to bring comfort and
                warmth into your everyday moments.
              </p>
              <div className="flex items-center gap-3 mt-7">
                {socials.map(({ href, name, label, Icon }) => (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 grid place-items-center rounded-full border border-[#996836]/50 text-[#996836] hover:bg-[#996836] hover:text-[#F7F3EF] hover:border-[#996836] transition"
                    aria-label={label}
                  >
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#4A3426]">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#996836]/50 px-2.5 py-1.5">
                  <Banknote className="w-3 h-3 text-[#996836]" /> Pay online or cash on delivery
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#996836]/50 px-2.5 py-1.5">
                  <Clock className="w-3 h-3 text-[#996836]" /> 2–4 day Metro Manila delivery
                </span>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h4 className="text-[10px] tracking-[0.26em] uppercase text-[#996836] mb-5">Shop</h4>
              <ul className="space-y-3 text-sm">
                <li><Link href="/candles" className="text-[#4A3426] hover:text-[#996836] transition">Scented Candles</Link></li>
                <li><Link href="/mugs" className="text-[#4A3426] hover:text-[#996836] transition">Ceramic Mugs</Link></li>
                <li><Link href="/candles?availability=in_stock" className="text-[#4A3426] hover:text-[#996836] transition">In stock now</Link></li>
                <li><Link href="/candles?sort=newest" className="text-[#4A3426] hover:text-[#996836] transition">New arrivals</Link></li>
                <li><Link href="/search" className="text-[#4A3426] hover:text-[#996836] transition">Search</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h4 className="text-[10px] tracking-[0.26em] uppercase text-[#996836] mb-5">Help</h4>
              <ul className="space-y-3 text-sm">
                <li><Link href="/about" className="text-[#4A3426] hover:text-[#996836] transition">Our story</Link></li>
                <li><Link href="/contact" className="text-[#4A3426] hover:text-[#996836] transition">Contact us</Link></li>
                <li><Link href="/contact#contact-form" className="text-[#4A3426] hover:text-[#996836] transition">Shipping &amp; returns</Link></li>
                <li><Link href="/account/orders" className="text-[#4A3426] hover:text-[#996836] transition">Track an order</Link></li>
                <li><Link href="/cart" className="text-[#4A3426] hover:text-[#996836] transition">Shopping cart</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-4">
              <h4 className="text-[10px] tracking-[0.26em] uppercase text-[#996836] mb-5">Visit the studio</h4>
              <ul className="space-y-4 text-sm">
                <li className="flex gap-3">
                  <MapPin className="w-4 h-4 mt-0.5 text-[#996836] shrink-0" />
                  <span className="text-[#4A3426]">Lipa, Batangas, Philippines</span>
                </li>
                <li className="flex gap-3">
                  <Mail className="w-4 h-4 mt-0.5 text-[#996836] shrink-0" />
                  <a href="mailto:Delacruzliezl367@gmail.com" className="text-[#4A3426] hover:text-[#996836] transition break-all">
                    Delacruzliezl367@gmail.com
                  </a>
                </li>
                <li className="flex gap-3">
                  <Phone className="w-4 h-4 mt-0.5 text-[#996836] shrink-0" />
                  <a href="tel:+639672690020" className="text-[#4A3426] hover:text-[#996836] transition">
                    +63 967 269 0020
                  </a>
                </li>
                <li className="flex gap-3">
                  <Clock className="w-4 h-4 mt-0.5 text-[#996836] shrink-0" />
                  <span className="text-[#4A3426]">{STORE_HOURS}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="h-px bg-[#996836]/30 my-10" />

          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-[11px] text-[#4A3426]/80">
            <p>&copy; {year} Angel&rsquo;s Touch. Hand-poured in Taguig, Philippines.</p>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <Link href="/contact" className="text-[#4A3426] hover:text-[#996836] transition">Shipping &amp; returns</Link>
              <Link href="/login?next=/admin" className="text-[#4A3426] hover:text-[#996836] transition">Staff login</Link>
              <span className="font-display text-sm italic text-[#996836]">{SITE_TAGLINE}</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
