'use client';

import { useCallback, useEffect, useState } from 'react';

const WISHLIST_KEY = 'at-wishlist';

function readWishlist(): number[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((value): value is number => typeof value === 'number') : [];
  } catch {
    return [];
  }
}

/**
 * Browser-local wishlist, shared by both carousels. There is no wishlist
 * table in the database, so the list lives in localStorage; an
 * `at-wishlist` event keeps mug and candle hearts in sync on the same page.
 */
export function useWishlist() {
  const [ids, setIds] = useState<number[]>([]);

  useEffect(() => {
    const sync = () => setIds(readWishlist());
    sync();
    window.addEventListener('at-wishlist', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('at-wishlist', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggle = useCallback((id: number) => {
    const current = readWishlist();
    const next = current.includes(id) ? current.filter((value) => value !== id) : [...current, id];
    setIds(next);
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
    } catch {
      // A full or blocked storage must not stop the button from answering.
    }
    window.dispatchEvent(new Event('at-wishlist'));
  }, []);

  return { ids, toggle };
}
