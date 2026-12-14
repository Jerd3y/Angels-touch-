import Link from 'next/link';
import { ArrowRight, BadgeCheck, Flame, FlaskConical, Gift, Leaf, PackageOpen, Timer, Truck } from 'lucide-react';
import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from '@/lib/constants';
import { getSectionImages } from '@/lib/data';
import { money, productImageUrl } from '@/lib/format';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Us',
  description: 'A small studio for light, warmth and slow mornings — the story behind Angel’s Touch.',
};

const VALUES = [
  ['Fresh Coconut', 'Opening, creamy and clean — like a morning you actually want to keep.'],
  ['Bergamot & Amber', 'Bright citrus settling into something warm and woody.'],
  ['Lavender Dusk', 'Quiet, slow and a little nostalgic.'],
  ['Sandalwood Home', 'Creamy woods for the hour before everyone else wakes up.'],
  ['Vanilla Cloud', 'Soft, warm, never too sweet.'],
];

const STEPS = [
  [
    FlaskConical,
    'We pour in small batches',
    'Every candle is hand-poured in batches of forty or fewer, cured for two weeks, and weighed by hand before it is boxed.',
  ],
  [
    Timer,
    'We test every wick',
    'Each wick is lit, trimmed and burned in-house for the full burn time. If a scent does not hold, it does not ship.',
  ],
  [
    Gift,
    'We pack with care',
    'Boxes are wrapped by hand in recycled kraft paper with a handwritten note, because the unboxing is part of the gift.',
  ],
];

const PROMISES = [
  [Leaf, 'Soy–coconut wax', 'Clean, slow burn with no soot on your walls.'],
  [PackageOpen, 'Plastic-free packing', 'Kraft paper, paper tape, and nothing else.'],
  [Truck, 'Metro Manila delivery', `Flat ${money(DELIVERY_FEE)} fee, free over ${money(FREE_DELIVERY_THRESHOLD)}.`],
  [BadgeCheck, 'Secure checkout', 'GCash verification or cash on delivery. No card details stored.'],
];

export default async function AboutPage() {
  const sectionImages = await getSectionImages();
  return (
    <>
      <section className="relative overflow-hidden paper">
        <div className="shell grid items-center gap-12 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
          <div className="lg:col-span-6">
            <p className="eyebrow eyebrow-line">Our story</p>
            <h1 className="font-display mt-5 text-[2.3rem] leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
              A small studio for light, warmth and <em className="italic text-sage-ink">slow mornings.</em>
            </h1>
            <p className="lede mt-6 max-w-lg">
              Angel&rsquo;s Touch began with one candle, one wooden spoon, and a stubborn belief that a room can feel
              different just because something is burning in it.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/candles" className="btn btn-primary">
                Shop candles <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link href="/mugs" className="btn btn-outline">Shop mugs</Link>
            </div>
          </div>

          <div className="relative lg:col-span-6">
            <div className="arch-frame aspect-[4/5] w-full max-w-lg mx-auto lg:ml-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sectionImages.aboutCandle ? productImageUrl(sectionImages.aboutCandle.src) : '/images/hero.svg'}
                alt={sectionImages.aboutCandle ? sectionImages.aboutCandle.alt : "Angel's Touch candle studio"}
                className="h-full w-full object-cover"
                fetchPriority="high"
              />
            </div>
            <div className="absolute -bottom-5 left-0 hidden items-center gap-4 rounded-lg border border-beige/80 bg-cream/95 px-5 py-4 shadow-lift backdrop-blur-sm sm:flex">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-blush/50 text-coffee">
                <Flame className="w-5 h-5" />
              </span>
              <span>
                <span className="block font-display text-lg leading-none">Est. 2021</span>
                <span className="mt-1 block text-[10px] uppercase tracking-[0.16em] text-warmgray/70">
                  hand-poured in Taguig
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell grid gap-10 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
        <div className="lg:col-span-5">
          <p className="eyebrow eyebrow-line">Why we make candles</p>
          <h2 className="font-display mt-4 text-3xl leading-tight sm:text-[2.5rem]">Comfort you can schedule.</h2>
        </div>
        <div className="space-y-5 text-[15px] leading-[1.95] text-warmgray lg:col-span-7">
          <p>
            We started Angel&rsquo;s Touch in a one-window studio in Taguig, burning test batches after everyone else
            had gone home. The idea was simple: make the objects you reach for when you need to feel like yourself
            again — and make them properly.
          </p>
          <p>
            Our candles are poured from a soy–coconut blend that burns clean and slow, and our mugs are thrown in small
            runs and glazed by hand. Nothing is mass produced, and nothing leaves the studio before it has lived in our
            own homes for a while.
          </p>
          <p className="font-display text-xl italic text-navy">
            Two collections, one purpose: to bring comfort and warmth into your everyday moments.
          </p>
        </div>
      </section>

      <section className="border-y border-beige/60 bg-white/55 paper">
        <div className="shell py-16 lg:py-24">
          <div className="mx-auto max-w-2xl text-center reveal">
            <p className="eyebrow eyebrow-line">How it&rsquo;s made</p>
            <h2 className="font-display mt-4 text-3xl sm:text-[2.5rem]">Three things we never skip</h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map(([Icon, title, body], index) => (
              <div
                key={title as string}
                className={`rounded-xl border border-beige/90 bg-cream p-8 shadow-soft reveal ${
                  index === 1 ? 'md:mt-8' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-full border border-beige/70 bg-ivory text-coffee">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-display text-2xl text-beige">0{index + 1}</span>
                </div>
                <h3 className="font-display mt-5 text-xl">{title as string}</h3>
                <p className="mt-3 text-sm leading-[1.85] text-warmgray">{body as string}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="shell py-16 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow eyebrow-line">Find your scent</p>
            <h2 className="font-display mt-4 text-3xl leading-tight sm:text-[2.5rem]">
              Five signatures, no wrong answers.
            </h2>
            <p className="lede mt-5">
              Most people land on one and stay there. Most people also try three first — that is what the discovery set
              is for.
            </p>
            <Link href="/candles" className="btn btn-primary mt-8">
              Browse all candles <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <ul className="space-y-3 lg:col-span-7">
            {VALUES.map(([name, note], index) => (
              <li
                key={name}
                className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg border border-beige/80 bg-cream px-6 py-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:border-coffee/30"
              >
                <span className="text-[10px] uppercase tracking-[0.16em] text-warmgray/50">0{index + 1}</span>
                <span className="font-display text-lg">{name}</span>
                <span className="text-sm text-warmgray">{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="shell pb-20 lg:pb-28">
        <div className="grid gap-px overflow-hidden rounded-xl border border-beige/90 bg-beige/70 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(([Icon, title, body]) => (
            <div key={title as string} className="bg-cream p-6">
              <Icon className="h-5 w-5 text-coffee" />
              <p className="mt-4 text-sm font-semibold">{title as string}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-warmgray">{body as string}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
