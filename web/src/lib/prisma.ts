import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const logQueries = process.env.PERF_LOG === '1';

function createClient(): PrismaClient {
  const client = new PrismaClient({
    log: logQueries
      ? [{ emit: 'event', level: 'query' }]
      : process.env.NODE_ENV === 'development'
        ? ['warn', 'error']
        : ['error'],
  });

  if (logQueries) {
    // Query-level timings are noisy, so they stay behind PERF_LOG=1.
    (client as unknown as { $on: (event: 'query', cb: (e: { query: string; duration: number }) => void) => void }).$on(
      'query',
      (event) => {
        console.log(
          JSON.stringify({
            level: 'db',
            query: event.query.replace(/\s+/g, ' ').slice(0, 180),
            durationMs: event.duration,
          }),
        );
      },
    );
  }

  return client;
}

/**
 * One client per process. The global cache is now used in every environment,
 * not just development: on Vercel a warm function reuses the same client and
 * its connection pool instead of opening a new pool per module reload.
 */
export const prisma = globalForPrisma.prisma ?? createClient();
globalForPrisma.prisma = prisma;
