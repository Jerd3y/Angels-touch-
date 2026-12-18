import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { createSession } from '@/lib/session';
import { hitRateLimit, requestIp } from '@/lib/rate-limit';

// A real bcrypt hash so a missing account costs the same time as a wrong password.
const DUMMY_HASH = '$2b$12$i57fsR44Acp.LJwm9DW3w.ImYbXZ7VRzI1MAsUs6dswRiKXcB/60O';

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === 'string' ? value : '';
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('://') || next.includes('..')) return '';
  if (/[\\\u0000-\u001f]/.test(next)) return '';
  return next;
}

function seeOther(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    return new Response('Please reopen the sign-in page.', { status: 403 });
  }
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get('content-length')) > 16384) return new Response(null, { status: 413 });
  const formData = await request.formData();
  const next = safeNext(formData.get('next'));
  function fail(reason: string) {
    const params = new URLSearchParams({ error: reason });
    if (next) params.set('next', next);
    return seeOther('/login?' + params.toString());
  }

  try {
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const password = String(formData.get('password') ?? '');

    if (!email || !password) {
      return fail('missing');
    }
    if (email.length > 160 || password.length > 200) {
      return fail('invalid');
    }

    const ip = await requestIp();
    const perIp = hitRateLimit(`login-ip:${ip}`, 20, 10 * 60 * 1000);
    if (!perIp.allowed) return fail('limit');

    const perEmail = hitRateLimit(`login-email:${email}`, 5, 15 * 60 * 1000);
    if (!perEmail.allowed) return fail('limit');

    const user = await prisma.user.findUnique({ where: { email } });
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !passwordMatches) {
      return fail('invalid');
    }

    if (user.status !== 'active') {
      return fail('blocked');
    }

    if ((next === '/admin' || next.startsWith('/admin/')) && user.role !== 'admin') {
      return fail('customer');
    }
    await createSession(user.id);
    return seeOther(next || (user.role === 'admin' ? '/admin' : '/'));
  } catch {
    console.error('Login service unavailable');
    return fail('unavailable');
  }
}
