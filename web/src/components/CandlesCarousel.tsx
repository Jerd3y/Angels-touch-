import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, Flame } from 'lucide-react';
import { ProductMarquee } from './ProductMarquee';
import { toCarouselItem } from './carouselItem';
import { getFeaturedCandles, reviewStatsFor } from '@/lib/data';
import type { ReactNode } from 'react';

/**
 * Home page candles section ("Illuminate Your Moments"). The marquee moves
 * products from left to right — opposite to the mugs section. Data comes
 * from the featured candles in the database; an empty or failed read
 * simply leaves the section off the page.
 */
export async function CandlesCarousel() {
  let products: Awaited<ReturnType<typeof getFeaturedCandles>> = [];
  let error = false;

  try {
    products = await getFeaturedCandles(8);
  } catch {
    error = true;
  }

  if (error || !products.length) return null;

  const stats = await reviewStatsFor(products.map((product) => product.id));
  const items = products.map((product) => toCarouselItem(product, stats));

  return (
    <CandlesSection>
      <ProductMarquee items={items} direction="right" label="Candles" />
    </CandlesSection>
  );
}

function CandlesSection({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-sand/60 bg-transparent section">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-70"
        style={{
          background:
            'radial-gradient(60% 100% at 50% 0%, rgba(221, 166, 79, 0.16) 0%, transparent 70%), radial-gradient(45% 90% at 88% 30%, rgba(221, 166, 79, 0.12) 0%, transparent 70%), radial-gradient(40% 80% at 8% 60%, rgba(233, 221, 206, 0.5) 0%, transparent 70%)',
        }}
        aria-hidden
      />
      <div className="shell relative">
        <header className="mx-auto max-w-2xl text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-sand bg-paper text-clay shadow-soft">
            <Flame className="h-6 w-6" aria-hidden strokeWidth={1.4} />
          </span>
          <h2 className="font-display mt-7 text-[2.6rem] italic leading-[1.05] text-navy sm:text-[3rem]">
            Illuminate Your Moments
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[1.05rem] leading-[1.8] text-[#85817c] sm:text-[1.25rem]">
            Discover beautiful scents that make every moment special.
          </p>
          <span className="mx-auto mt-7 block h-px w-16 bg-sand" aria-hidden />
        </header>

        {children}

        <div className="mt-11 flex justify-center sm:justify-end">
          <Link
            href="/candles"
            className="btn btn-primary btn-lg group !rounded-full !px-9 normal-case sm:!tracking-[0.12em]"
          >
            View All Candles
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function CandlesCarouselSkeleton() {
  return (
    <CandlesSection>
      <div aria-hidden className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="animate-pulse rounded-[1.5rem] border border-sand bg-card p-2.5 shadow-soft">
            <div className="aspect-[4/5] rounded-[1.15rem] bg-sage-soft" />
            <div className="space-y-3 p-4">
              <div className="h-2.5 w-1/3 rounded bg-sage-soft" />
              <div className="h-5 w-3/4 rounded bg-sage-soft" />
              <div className="h-8 w-2/5 rounded bg-sage-soft" />
            </div>
          </div>
        ))}
      </div>
    </CandlesSection>
  );
}

export function CandlesCarouselWithFallback() {
  return (
    <Suspense fallback={<CandlesCarouselSkeleton />}>
      <CandlesCarousel />
    </Suspense>
  );
}
