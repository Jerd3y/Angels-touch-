/**
 * Small, dependency-free performance logger.
 *
 * Every server action and page data load can time itself. Logs are JSON on one
 * line so they can be searched in Vercel's log explorer, for example:
 *   {"level":"perf","api":"action:cart.add","totalMs":840,"status":"success"}
 *
 * Nothing is logged for fast requests unless PERF_LOG=1. Slow requests are
 * always logged so problems show up without extra setup.
 */

const SLOW_MS = Number(process.env.PERF_SLOW_MS ?? 400);
const LOG_ALL = process.env.PERF_LOG === '1';

export type PerfStatus = 'success' | 'error';

function isRedirect(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT');
}

export function startPerf(api: string): (status?: PerfStatus, extra?: Record<string, unknown>) => void {
  const startedAt = performance.now();
  return (status = 'success', extra = {}) => {
    const totalMs = Math.round(performance.now() - startedAt);
    if (!LOG_ALL && totalMs < SLOW_MS) return;
    console.log(
      JSON.stringify({
        level: 'perf',
        api,
        totalMs,
        status,
        ...extra,
      }),
    );
  };
}

/**
 * Runs a server action and logs its duration. Redirects count as success:
 * Next throws a special error to navigate, which is not a failure.
 */
export function withPerf<Args extends unknown[], Result>(
  api: string,
  fn: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  return async (...args: Args) => {
    const done = startPerf(api);
    try {
      const result = await fn(...args);
      done('success');
      return result;
    } catch (error) {
      done(isRedirect(error) ? 'success' : 'error');
      throw error;
    }
  };
}

/** Times a database call so a slow query is easy to spot in the same log. */
export async function timeDb<T>(label: string, query: () => Promise<T>): Promise<T> {
  const startedAt = performance.now();
  try {
    return await query();
  } finally {
    const durationMs = Math.round(performance.now() - startedAt);
    if (LOG_ALL || durationMs >= SLOW_MS) {
      console.log(JSON.stringify({ level: 'db', query: label, durationMs }));
    }
  }
}
