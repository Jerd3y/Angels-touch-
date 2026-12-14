import { headers } from 'next/headers';

/**
 * Small in-process rate limiter.
 *
 * This is deliberately dependency-free: it stops casual brute-force, form spam
 * and upload flooding on a single instance. On a multi-instance deployment use
 * a shared store (Upstash Redis, Vercel KV, or a Postgres table) instead.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function prune(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = { allowed: true; remaining: number } | { allowed: false; retryAfter: number };

export function hitRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_BUCKETS) prune(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (existing.count >= limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count };
}

export function waitText(seconds: number): string {
  if (seconds >= 3600) {
    const hours = Math.ceil(seconds / 3600);
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  if (seconds >= 60) {
    const minutes = Math.ceil(seconds / 60);
    return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  }
  return `${seconds} second${seconds === 1 ? '' : 's'}`;
}

export function tooManyAttempts(retryAfter: number): string {
  return `Too many attempts. Please try again in ${waitText(retryAfter)}.`;
}

/**
 * Best-effort client IP for rate-limit keys. Hosting platforms overwrite
 * x-forwarded-for; do not treat this value as authentication.
 */
export async function requestIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return headerStore.get('x-real-ip')?.trim() || 'unknown';
}
