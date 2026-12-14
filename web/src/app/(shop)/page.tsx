import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Banknote, Coffee, Flame, Hand, Leaf, PackageCheck, Sparkles, Truck } from 'lucide-react';
import { MugsCarouselWithFallback } from '@/components/MugsCarousel';
import { CandlesCarouselWithFallback } from '@/components/CandlesCarousel';
import { CartToast } from '@/components/CartToast';
import { Stars } from '@/components/Stars';
import { getApprovedReviews, getProductCounts, getSectionImages } from '@/lib/data';
import { productImageUrl, timeAgo } from '@/lib/format';
import { SITE_NAME, FREE_DELIVERY_THRESHOLD } from '@/lib/constants';
import { money } from '@/lib/format';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Angel's Touch — Scented Candles & Ceramic Mugs",
  description:
    'Hand-poured scented candles and aesthetic ceramic mugs made to brighten your everyday moments. Every Light Has a Purpose.',
};

const NEWSLETTER_MESSAGES: Record<string, { type: 'success' | 'error' | 'info'; text: string }> = {
  ok: { type: 'success', text: 'Welcome to the list. Watch your inbox for new pours and fresh glazes.' },
  exists: { type: 'info', text: 'You are already on the list — thank you for staying close.' },
  invalid: { type: 'error', text: 'Please enter a valid email address.' },
  'rate-limited': { type: 'error', text: 'Too many sign-ups from this connection. Please try again later.' },
};

const PROMISES = [
  {
    icon: Hand,
    title: 'Poured by hand',
    copy: 'Small batches of forty or fewer, cured for two full weeks before they ever reach a box.',
  },
  {
    icon: Leaf,
    title: 'Considered materials',
    copy: 'Soy wax, cotton wicks and stoneware glazed in quiet, coastal tones.',
  },
  {
    icon: Truck,
    title: 'Wrapped for arrival',
    copy: `Flat ${money(75)} Metro Manila delivery, complimentary over ${money(FREE_DELIVERY_THRESHOLD)}.`,
  },
  {
    icon: PackageCheck,
    title: 'GCash or cash on delivery',
    copy: 'Pay online with a GCash transfer and receipt upload, or pay the rider when your parcel arrives.',
  },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ newsletter?: string; cart?: string }>;
}) {
  const params = await searchParams;
  const [counts, reviews, sectionImages] = await Promise.all([
    getProductCounts(),
    getApprovedReviews(3),
    getSectionImages(),
  ]);

  const notice = params.newsletter ? NEWSLETTER_MESSAGES[params.newsletter] : null;

  const categoryCards = [
    {
      slug: 'candles',
      title: 'Scented Candles',
      kicker: 'For the evening hour',
      image: sectionImages.candleCategory
        ? productImageUrl(sectionImages.candleCategory.src)
        : '/images/category-candles.svg',
      copy:
        'Sea salt, vanilla, lavender and sandalwood — coastal scent profiles poured into reusable glass and ceramic vessels.',
      count: counts[1] ?? 0,
      icon: <Flame className="w-3 h-3" />,
    },
    {
      slug: 'mugs',
      title: 'Ceramic Mugs',
      kicker: 'For the slow morning',
      image: sectionImages.mugCategory
        ? productImageUrl(sectionImages.mugCategory.src)
        : '/images/category-mugs.svg',
      copy:
        'Cats, daisies, bears and quiet minimal lines. Hand-glazed stoneware that fits three fingers and holds 300–400 ml.',
      count: counts[2] ?? 0,
      icon: <Coffee className="w-3 h-3" />,
    },
  ];

  return (
    <>
      <CartToast show={params.cart === 'added'} />

      {notice ? (
        <div className="shell pt-5">
          <div className={`alert alert-${notice.type}`} role="status">
            <p>{notice.text}</p>
          </div>
        </div>
      ) : null}

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden paper">
        <div className="shell relative">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center min-h-[560px] lg:min-h-[700px] py-14 lg:py-20">
            <div className="lg:col-span-5 max-w-xl hero-rise">
              <p className="eyebrow eyebrow-line">Scented candles · Ceramic mugs</p>
              <h1 className="hero-title mt-6 font-display">
                Find your
                <br />
                <em className="italic text-sage-ink">everyday</em> comfort.
              </h1>
              <p className="lede mt-7 max-w-md">
                Beautiful candles and one-of-a-kind mugs, made to soften the ordinary. Poured, glazed and wrapped in
                our little coastal studio.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 mt-10">
                <Link href="/candles" className="btn btn-primary btn-lg">
                  <Flame className="w-4 h-4" /> Shop candles
                </Link>
                <Link href="/mugs" className="btn btn-outline btn-lg">
                  <Coffee className="w-4 h-4" /> Shop mugs
                </Link>
              </div>

              <ul className="flex flex-wrap items-center gap-x-7 gap-y-3 mt-12 text-[10px] tracking-[0.2em] uppercase text-coffee">
                <li className="flex items-center gap-2"><Hand className="w-3.5 h-3.5" /> Hand poured</li>
                <li className="flex items-center gap-2"><Leaf className="w-3.5 h-3.5" /> Soy wax</li>
                <li className="flex items-center gap-2"><Banknote className="w-3.5 h-3.5" /> GCash or cash on delivery</li>
              </ul>
            </div>

            <div className="lg:col-span-7 relative hero-fade">
              <div className="arch-frame aspect-[5/4] sm:aspect-[4/3] lg:aspect-[7/6] w-full max-w-2xl mx-auto lg:ml-auto relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sectionImages.hero ? productImageUrl(sectionImages.hero.src) : '/uploads/hero.webp'}
                  alt={sectionImages.hero ? sectionImages.hero.alt : 'Fraise Sucrée dessert candles and green Christmas and bear ceramic mugs'}
                  className="w-full h-full object-cover object-center"
                  fetchPriority="high"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/12 via-transparent to-transparent" />
              </div>

              <div className="absolute -bottom-4 left-3 sm:left-8 lg:left-2 rounded-lg border border-beige/80 bg-cream/95 px-4 py-3 shadow-soft backdrop-blur-sm animate-float">
                <p className="text-[9px] uppercase tracking-[0.24em] text-coffee">Small batch · No. 24</p>
                <p className="font-display text-lg mt-1 leading-none">Fresh Coconut</p>
              </div>

              <div className="hidden sm:flex absolute top-6 right-2 lg:-right-2 flex-col items-center gap-1 rounded-full border border-beige/80 bg-cream/95 px-4 py-3 shadow-soft backdrop-blur-sm">
                <Sparkles className="w-4 h-4 text-sage" />
                <span className="text-[8px] uppercase tracking-[0.18em] text-coffee text-center leading-tight">
                  Cured<br />14 days
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Collections ──────────────────────────────────────────── */}
      <section className="shell section">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div className="max-w-xl reveal">
            <p className="eyebrow eyebrow-line">Two collections</p>
            <h2 className="font-display text-3xl sm:text-[2.6rem] mt-4 leading-tight">Choose your ritual</h2>
          </div>
          <p className="lede max-w-sm reveal sm:text-right">
            Two collections, one shared cart. Light a candle for the evening, or reach for a mug that makes the
            morning softer.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mt-12">
          {categoryCards.map((card) => (
            <article
              key={card.slug}
              className="group relative overflow-hidden rounded-xl border border-beige/90 bg-cream shadow-soft transition duration-500 hover:-translate-y-1 hover:shadow-lift reveal"
            >
              <Link href={`/${card.slug}`} className="block">
                <div className="card-media aspect-[4/3] max-h-[420px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.image} alt={card.title} className="!object-cover" loading="lazy" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/70 via-navy/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 lg:p-8 flex items-end justify-between gap-4">
                    <div className="text-ivory">
                      <p className="text-[9px] uppercase tracking-[0.26em] text-ivory/70">{card.kicker}</p>
                      <h3 className="font-display text-2xl lg:text-[2rem] mt-2 leading-none">{card.title}</h3>
                    </div>
                    <span className="grid place-items-center w-11 h-11 rounded-full border border-ivory/40 bg-ivory/10 text-ivory backdrop-blur-sm transition duration-300 group-hover:bg-ivory group-hover:text-navy">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
                <div className="p-6 lg:p-8">
                  <div className="flex items-center justify-between gap-4">
                    <span className="badge border-beige bg-ivory text-coffee">
                      {card.icon}
                      {card.count} {card.count === 1 ? 'piece' : 'pieces'}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-coffee">Shop now</span>
                  </div>
                  <p className="text-sm text-warmgray leading-[1.8] mt-4">{card.copy}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* ── Discover Our Mugs / Illuminate Your Moments ────────── */}
      <MugsCarouselWithFallback />
      <CandlesCarouselWithFallback />

      {/* ── Brand story ──────────────────────────────────────────── */}
      <section className="shell section">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6 grid grid-cols-2 gap-4 sm:gap-5">
            <figure className="overflow-hidden rounded-xl border border-beige/80 reveal">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sectionImages.aboutCandle ? productImageUrl(sectionImages.aboutCandle.src) : '/images/about-candles.svg'}
                alt={sectionImages.aboutCandle ? sectionImages.aboutCandle.alt : 'Hand-poured candles on a linen table'}
                className="w-full aspect-[4/5] object-cover"
                loading="lazy"
              />
            </figure>
            <figure className="overflow-hidden rounded-xl border border-beige/80 mt-10 reveal">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sectionImages.aboutMug ? productImageUrl(sectionImages.aboutMug.src) : '/images/about-mugs.svg'}
                alt={sectionImages.aboutMug ? sectionImages.aboutMug.alt : 'Ceramic mugs on a morning table'}
                className="w-full aspect-[4/5] object-cover"
                loading="lazy"
              />
            </figure>
          </div>

          <div className="lg:col-span-6 reveal">
            <p className="eyebrow eyebrow-line">Our story</p>
            <h2 className="font-display text-3xl sm:text-[2.7rem] mt-4 leading-tight">
              Made for your <em className="italic text-sage-ink">everyday</em> moments.
            </h2>
            <p className="lede mt-6">
              {SITE_NAME} brings together beautiful scented candles and unique ceramic mugs to make everyday moments
              feel a little more considered. From relaxing evenings to your favourite morning coffee, every piece is
              designed to bring comfort and warmth into your home.
            </p>
            <p className="lede mt-4">
              We pour in small batches, glaze by hand, and keep our catalogue deliberately separate — so you can fill
              your shelf with light, with coffee, or with both.
            </p>

            <dl className="grid grid-cols-3 gap-4 sm:gap-6 mt-10 pt-8 border-t border-beige">
              <div>
                <dt className="font-display text-3xl text-coffee">{counts[1] ?? 0}</dt>
                <dd className="text-[10px] uppercase tracking-[0.16em] text-warmgray/70 mt-1.5">Candle scents</dd>
              </div>
              <div>
                <dt className="font-display text-3xl text-coffee">{counts[2] ?? 0}</dt>
                <dd className="text-[10px] uppercase tracking-[0.16em] text-warmgray/70 mt-1.5">Mug designs</dd>
              </div>
              <div>
                <dt className="font-display text-3xl text-coffee">{(counts[1] ?? 0) + (counts[2] ?? 0)}</dt>
                <dd className="text-[10px] uppercase tracking-[0.16em] text-warmgray/70 mt-1.5">Pieces in store</dd>
              </div>
            </dl>

            <Link href="/about" className="btn btn-primary mt-10">
              Read our story <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Why choose us ────────────────────────────────────────── */}
      <section className="bg-navy text-ivory">
        <div className="shell section">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-4 reveal">
              <p className="eyebrow text-blush eyebrow-line">Why Angel&rsquo;s Touch</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] mt-4 leading-tight text-ivory">
                Small details,
                <br /> quietly done well.
              </h2>
              <p className="text-sm leading-[1.9] text-ivory/55 mt-5 max-w-sm">
                No mass production, no shortcuts. Just four promises we keep with every order that leaves the studio.
              </p>
              <Link href="/about" className="btn btn-blush mt-8">
                Meet the studio <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="lg:col-span-8 grid sm:grid-cols-2 gap-px overflow-hidden rounded-xl border border-ivory/12 bg-ivory/12">
              {PROMISES.map(({ icon: Icon, title, copy }) => (
                <div key={title} className="bg-navy p-7 lg:p-8 transition-colors duration-300 hover:bg-navy/70">
                  <span className="grid place-items-center w-11 h-11 rounded-full border border-ivory/15 bg-ivory/5 text-blush">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <h3 className="font-display text-xl mt-5 text-ivory">{title}</h3>
                  <p className="text-sm leading-[1.8] text-ivory/55 mt-2.5">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Testimonials ─────────────────────────────────────────── */}
      {reviews.length ? (
        <section className="shell section">
          <div className="text-center max-w-2xl mx-auto reveal">
            <p className="eyebrow eyebrow-line">From our customers</p>
            <h2 className="font-display text-3xl sm:text-[2.6rem] mt-4">Real words, real orders</h2>
            <p className="lede mt-5">
              Every review here was written by a registered customer about a piece they actually bought.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mt-14">
            {reviews.map((review) => (
              <figure
                key={review.id}
                className="relative flex flex-col rounded-xl border border-beige/90 bg-cream p-7 lg:p-8 shadow-soft transition duration-500 hover:-translate-y-1 hover:shadow-lift reveal"
              >
                <span className="absolute right-6 top-5 font-display text-5xl leading-none text-beige" aria-hidden>
                  &rdquo;
                </span>
                <Stars rating={review.rating} size="w-3.5 h-3.5" />
                <blockquote className="text-sm leading-[1.85] text-warmgray mt-5 flex-1">
                  &ldquo;{review.comment}&rdquo;
                </blockquote>
                <figcaption className="mt-7 pt-5 border-t border-beige/80 flex items-center gap-3">
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-sage-soft text-moss text-sm font-medium">
                    {review.user.fullName.charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{review.user.fullName}</span>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-warmgray/70 mt-1">
                      <Link
                        href={`/${review.product.category.slug}/${review.product.slug}`}
                        className="hover:text-coffee transition"
                      >
                        {review.product.name}
                      </Link>{' '}
                      · {timeAgo(review.createdAt)}
                    </span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
