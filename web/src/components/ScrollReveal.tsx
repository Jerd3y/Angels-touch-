'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Adds a gentle scroll reveal to every `.reveal` element on the page.
 * The `reveal-ready` class is only added once JS is running, so content
 * stays visible when JavaScript is disabled or reduced motion is requested.
 */
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (!nodes.length) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      nodes.forEach((node) => node.classList.add('is-in'));
      return;
    }

    const inView = (node: HTMLElement) => node.getBoundingClientRect().top < window.innerHeight * 0.92;
    nodes.forEach((node) => {
      if (inView(node)) node.classList.add('is-in');
    });
    root.classList.add('reveal-ready');

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    );

    nodes.forEach((node) => {
      if (!node.classList.contains('is-in')) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
