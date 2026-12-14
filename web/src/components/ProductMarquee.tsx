'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ProductMarqueeCard } from './ProductMarqueeCard';
import { useWishlist } from './useWishlist';
import type { CarouselProductItem } from './carouselItem';

type Direction = 'left' | 'right';

/** Must match the marquee duration in globals.css. */
const DURATION_SECONDS = 55;
/** Cards shown at once on desktop; drives repeats and the button step. */
const PER_VIEW = 4;

/**
 * Infinite CSS marquee for one collection. The product sequence is repeated
 * until one half of the track covers the viewport several times over, then
 * rendered twice, so the ±50% loop point lands on the same picture with no
 * visible jump. Two rules keep the motion honest: reduced motion means no
 * auto-play (the viewport scrolls by hand), and a Play/Pause button gives
 * every shopper a firm stop. Hover or keyboard focus pauses the motion for
 * as long as the pointer or focus stays in the section.
 *
 * The prev/next buttons shift the animation phase instead of scrolling, so
 * they never fight the keyframes. `touch-pan-x` lets a swipe travel on
 * touch screens without stealing the vertical page scroll; scroll-snap is
 * deliberately avoided because the browser can fight a shopper's drag.
 *
 * The duplicate half is inert and `aria-hidden`: assistive tech and the
 * tab order only ever meet each product once.
 */

function repeatsFor(items: CarouselProductItem[]): number {
  if (!items.length) return 1;
  // One half must be at least three viewports wide, so a very wide screen
  // never reaches the seam mid-loop.
  return Math.max(1, Math.ceil((PER_VIEW * 3) / items.length));
}

export function ProductMarquee({
  items,
  direction,
  label,
}: {
  items: CarouselProductItem[];
  direction: Direction;
  label: string;
}) {
  const sequence = useMemo(() => {
    const copies = repeatsFor(items);
    const out: CarouselProductItem[] = [];
    for (let copy = 0; copy < copies; copy += 1) out.push(...items);
    return out;
  }, [items]);

  const { ids, toggle } = useWishlist();

  const [paused, setPaused] = useState(false);
  const [phaseShift, setPhaseShift] = useState(0);

  // One page of cards as a fraction of the loop, expressed in seconds so it
  // can be applied as a negative animation delay.
  const pageSeconds = sequence.length ? (DURATION_SECONDS * PER_VIEW) / sequence.length : 0;

  function step(dir: 1 | -1) {
    // Advancing the phase moves the track forward in its travel direction:
    // leftward for mugs, rightward for candles. Both are "the next page".
    setPhaseShift((current) => current - dir * pageSeconds);
  }

  return (
    <div className="relative mt-12">
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        className="at-marquee no-scrollbar touch-pan-x focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
      >
        <div
          className={`at-marquee-track ${direction === 'left' ? 'at-marquee-left' : 'at-marquee-right'}`}
          style={{
            animationDelay: `${phaseShift}s`,
            ...(paused ? { animationPlayState: 'paused' as const } : null),
          }}
        >
          {[false, true].map((duplicate) => (
            <div
              key={duplicate ? 'dup' : 'orig'}
              aria-hidden={duplicate || undefined}
              inert={duplicate || undefined}
              className="flex shrink-0"
            >
              {sequence.map((item, index) => (
                <div
                  key={`${duplicate ? 'd' : 'o'}-${item.id}-${index}`}
                  className="w-[82vw] shrink-0 pr-6 sm:w-[46vw] lg:w-[min(23vw,19rem)] xl:w-[min(22vw,20rem)]"
                >
                  <ProductMarqueeCard item={item} saved={ids.includes(item.id)} onToggle={toggle} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-[34%] flex items-center justify-between">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label={`Previous ${label.toLowerCase()} page`}
          className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-sand/80 bg-paper text-navy shadow-soft transition hover:border-navy hover:bg-navy hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy max-sm:bg-paper/85 max-sm:backdrop-blur-sm"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label={`Next ${label.toLowerCase()} page`}
          className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-sand/80 bg-paper text-navy shadow-soft transition hover:border-navy hover:bg-navy hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy max-sm:bg-paper/85 max-sm:backdrop-blur-sm"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="mt-7 flex items-center justify-center">
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          aria-label={paused ? `Play ${label.toLowerCase()} animation` : `Pause ${label.toLowerCase()} animation`}
          className="inline-flex items-center gap-2 rounded-full border border-sand/80 bg-paper px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-navy shadow-soft transition hover:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          {paused ? (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden /> Play
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden /> Pause
            </>
          )}
        </button>
      </div>
    </div>
  );
}
