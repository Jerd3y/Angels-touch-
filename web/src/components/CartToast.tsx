'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';

/**
 * Confirms an add-to-cart after the server action sends the shopper back.
 * The `?cart=added` flag is cleared with a soft navigation so the toast can
 * appear again on the next add.
 */
export function CartToast({ show }: { show: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(show);

  useEffect(() => {
    if (!show) return;
    setOpen(true);

    // The action returns to the page top; put the shopper back where they were.
    let saved = '';
    try {
      saved = window.sessionStorage.getItem('at-return-scroll') ?? '';
      window.sessionStorage.removeItem('at-return-scroll');
    } catch {
      saved = '';
    }
    if (saved) {
      const y = Number(saved);
      const restore = () => {
        const previous = document.documentElement.style.scrollBehavior;
        document.documentElement.style.scrollBehavior = 'auto';
        window.scrollTo(0, y);
        document.documentElement.style.scrollBehavior = previous;
      };
      // The soft navigation below can reset the scroll, so retry briefly.
      window.requestAnimationFrame(restore);
      window.setTimeout(restore, 180);
      window.setTimeout(restore, 450);
    }

    router.replace('/', { scroll: false });
  }, [show, router]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setOpen(false), 4200);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!open) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      <div className="alert alert-success shadow-lift items-center bg-ivory">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sage-soft text-moss">
          <Check className="h-4 w-4" aria-hidden />
        </span>
        <p className="flex-1">Added to your cart.</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Dismiss notification"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-coffee transition hover:bg-ivory/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
