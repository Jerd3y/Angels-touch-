'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ProductMarqueeCard } from './ProductMarqueeCard';
import { useWishlist } from './useWishlist';
import type { CarouselProductItem } from './carouselItem';

type Direction = 'left' | 'right';

export function ProductMarquee({
  items,
  direction,
  label,
}: {
  items: CarouselProductItem[];
  direction: Direction;
  label: string;
}) {
  // Leave enough room on both sides for a full swipe, even with a short catalog.
  const sequence = useMemo(() => {
    const repeats = Math.ceil(8 / Math.max(1, items.length));
    return Array.from({ length: repeats }, () => items).flat();
  }, [items]);
  const { ids, toggle } = useWishlist();
  const viewport = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0);
  const touching = useRef(false);
  const hovering = useRef(false);
  const paused = useRef(false);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    const el = viewport.current;
    const track = el?.firstElementChild;
    if (!el || !track || !sequence.length) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const preference = () => {
      paused.current = motion.matches;
      setStopped(motion.matches);
    };
    preference();
    motion.addEventListener('change', preference);

    // Keep repeated cards tappable, but expose only one set of tab stops.
    track.querySelectorAll<HTMLElement>('[data-copy] a, [data-copy] button').forEach(node => {
      node.tabIndex = -1;
    });

    let width = 0;
    let frame = 0;
    let previous = 0;
    let remainder = 0;
    let visible = false;
    const resize = new ResizeObserver(() => {
      const next = track.getBoundingClientRect().width / 3;
      if (next && next !== width) {
        el.scrollLeft = width ? el.scrollLeft * next / width : next;
        width = next;
      }
    });
    resize.observe(track);

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = Math.min(50, now - previous);
      previous = now;
      if (!width || touching.current || hovering.current || now < holdUntil.current ||
          el.matches(':focus-visible') || el.querySelector(':focus-visible')) return;

      // Recenter on an identical copy only after native swipe momentum ends.
      let x = el.scrollLeft;
      if (x < width / 2) x += width;
      else if (x > width * 1.5) x -= width;
      if (!paused.current) {
        // Carry fractional pixels across frames for high-refresh phone screens.
        remainder += (direction === 'left' ? 1 : -1) * elapsed * 0.038;
        const pixels = Math.trunc(remainder);
        remainder -= pixels;
        x += pixels;
      }
      if (x !== el.scrollLeft) el.scrollLeft = x;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      if (visible) frame = requestAnimationFrame(tick);
      else cancelAnimationFrame(frame);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener('change', preference);
    };
  }, [direction, sequence.length]);

  function release() {
    touching.current = false;
    holdUntil.current = performance.now() + 1800;
  }

  function step(dir: 1 | -1) {
    const el = viewport.current;
    const card = el?.querySelector('[data-card]');
    if (!el || !card) return;
    const stride = card.getBoundingClientRect().width;
    const count = Math.max(1, Math.min(4, Math.floor(el.clientWidth / stride)));
    release();
    el.scrollBy({
      left: dir * stride * count,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }

  return (
    <div className="relative mt-12">
      <div
        ref={viewport}
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={0}
        onPointerEnter={event => { hovering.current = event.pointerType === 'mouse'; }}
        onPointerLeave={() => { hovering.current = false; }}
        onTouchStart={() => { touching.current = true; hovering.current = false; }}
        onTouchEnd={release}
        onTouchCancel={release}
        onWheel={release}
        onScroll={() => {
          const now = performance.now();
          if (now < holdUntil.current) holdUntil.current = Math.max(holdUntil.current, now + 250);
        }}
        className="at-marquee no-scrollbar focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy"
      >
        <div className="at-marquee-track">
          {[0, 1, 2].map(copy => (
            <div key={copy} className="flex shrink-0">
              {sequence.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  data-card=""
                  data-copy={copy !== 1 || index >= items.length ? '' : undefined}
                  aria-hidden={copy !== 1 || index >= items.length || undefined}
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
          onClick={() => {
            paused.current = !paused.current;
            setStopped(paused.current);
          }}
          aria-pressed={stopped}
          aria-label={stopped ? `Play ${label.toLowerCase()} animation` : `Pause ${label.toLowerCase()} animation`}
          className="inline-flex items-center gap-2 rounded-full border border-sand/80 bg-paper px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-navy shadow-soft transition hover:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          {stopped ? (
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
