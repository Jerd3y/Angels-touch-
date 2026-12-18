'use server';

import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';
import { createSession, destroySession } from '../session';
import { hitRateLimit, requestIp, tooManyAttempts } from '../rate-limit';
import { withPerf } from '../perf';

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: boolean;
  redirectTo?: string;
};

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === 'string' ? value : '';
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('://') || next.includes('..')) return '';
  if (/[\\\u0000-\u001f]/.test(next)) return '';
  return next;
}

async function registerActionImpl(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = String(formData.get('full_name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const phone = String(formData.get('phone') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('password_confirm') ?? '');
  const agree = formData.get('agree') === 'on';
  const next = safeNext(formData.get('next'));

  const ip = await requestIp();
  const limit = hitRateLimit(`register:${ip}`, 6, 60 * 60 * 1000);
  if (!limit.allowed) return { error: tooManyAttempts(limit.retryAfter) };

  const fieldErrors: Record<string, string> = {};

  if (fullName.length < 2 || fullName.length > 120) {
    fieldErrors.full_name = 'Please enter your full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    fieldErrors.email = 'Please enter a valid email address.';
  }
  if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
    fieldErrors.phone = 'Please enter a valid contact number (7–20 digits).';
  }
  if (password.length < 8) {
    fieldErrors.password = 'Password must be at least 8 characters.';
  } else if (password.length > 72) {
    // bcrypt only uses the first 72 bytes; reject longer input instead of silently truncating.
    fieldErrors.password = 'Password must be 72 characters or fewer.';
  } else if (password !== confirm) {
    fieldErrors.password_confirm = 'Passwords do not match.';
  }
  if (!agree) {
    fieldErrors.agree = 'Please accept the terms to create an account.';
  }

  if (Object.keys(fieldErrors).length) {
    return { fieldErrors };
  }

  let user: { id: number };
  try {
    const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) {
      return { fieldErrors: { email: 'That email is already registered. Try logging in instead.' } };
    }

    user = await prisma.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash: await bcrypt.hash(password, 12),
        role: 'customer',
      },
      select: { id: true },
    });
  } catch (error) {
    // A short database outage must not crash the page.
    console.error('[registerAction] database error', error);
    return { error: 'We cannot reach our account service right now. Please try again in a moment.' };
  }

  await createSession(user.id);
  // The client shows a success check, then moves on. This keeps the form
  // visible for the fade-out animation instead of a hard redirect.
  return { success: true, redirectTo: next || '/account/profile' };
}

export const registerAction = withPerf('action:auth.register', registerActionImpl);

export async function logoutAction(form?: FormData): Promise<void> {
  await destroySession();
  redirect(form?.get('switchAdmin') === 'yes' ? '/login?next=/admin' : '/');
}
