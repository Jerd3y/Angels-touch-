import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, Coffee } from 'lucide-react';
import { ProductMarquee } from './ProductMarquee';
import { toCarouselItem } from './carouselItem';
import { getFeaturedMugs, reviewStatsFor } from '@/lib/data';
import type { ReactNode } from 'react';

/**
 * Home page mugs section ("Discover Our Mugs"). The marquee moves products
 * from right to left. Data comes from the featured mugs in the database; an
 * empty or failed read simply leaves the section off the page.
 */
export async function MugsCarousel() {
  let products: Awaited<ReturnType<typeof getFeaturedMugs>> = [];
  let error = false;

  try {
    products = await getFeaturedMugs(8);
  } catch {
    error = true;
  }

  if (error || !products.length) return null;

  const stats = await reviewStatsFor(products.map((product) => product.id));
  const items = products.map((product) => toCarouselItem(product, stats));

  return (
    <MugsSection>
      <ProductMarquee items={items} direction="left" label="Mugs" />
    </MugsSection>
  );
}

function MugsSection({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-y border-sand/60 bg-transparent section">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-64 opacity-60"
        style={{
          background:
            'radial-gradient(60% 100% at 50% 0%, rgba(221, 166, 79, 0.1) 0%, transparent 70%), radial-gradient(40% 80% at 12% 20%, rgba(145, 161, 138, 0.12) 0%, transparent 70%)',
        }}
        aria-hidden
      />
      <div className="shell relative">
        <header className="mx-auto max-w-2xl text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-sand bg-paper text-clay shadow-soft">
            <Coffee className="h-6 w-6" aria-hidden strokeWidth={1.4} />
          </span>
          <h2 className="font-display mt-7 text-[2.6rem] italic leading-[1.05] text-navy sm:text-[3rem]">
            Discover Our Mugs
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[1.05rem] leading-[1.8] text-[#85817c] sm:text-[1.25rem]">
            Find your perfect companion for every sip.
          </p>
          <span className="mx-auto mt-7 block h-px w-16 bg-sand" aria-hidden />
        </header>

        {children}

        <div className="mt-11 flex justify-center sm:justify-end">
          <Link
            href="/mugs"
            className="btn btn-primary btn-lg group !rounded-full !px-9 normal-case sm:!tracking-[0.12em]"
          >
            View All Mugs
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function MugsCarouselSkeleton() {
  return (
    <MugsSection>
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
    </MugsSection>
  );
}

export function MugsCarouselWithFallback() {
  return (
    <Suspense fallback={<MugsCarouselSkeleton />}>
      <MugsCarousel />
    </Suspense>
  );
}
