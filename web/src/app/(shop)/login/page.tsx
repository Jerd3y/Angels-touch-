import { redirect } from 'next/navigation';
import { Flame } from 'lucide-react';
import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import { logoutAction } from '@/lib/actions/auth';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Log in' };

function safeNext(value: string | undefined): string {
  if (typeof value !== 'string' || /[\\\u0000-\u001f]/.test(value) || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) return '';
  return value;
}

const messages = new Map([
  ['missing', 'Please enter your email and password.'],
  ['invalid', 'Those details do not match an account. Please try again.'],
  ['limit', 'Too many sign-in attempts. Please wait 15 minutes and try again.'],
  ['blocked', 'That account is currently blocked. Please contact us.'],
  ['customer', 'This is a customer account. Use your administrator email to continue.'],
  ['unavailable', 'Sign-in is temporarily unavailable. Please try again in a moment.'],
]);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  const user = await getCurrentUser();

  const admin = next === '/admin' || next.startsWith('/admin/');
  if (admin && user && user.role !== 'admin') {
    return (
      <section className="shell py-20 text-center">
        <h1 className="font-display text-3xl">Administrator access required</h1>
        <p className="lede my-5">You’re signed in with a customer account. Switch to your administrator account to manage the shop.</p>
        <form action={logoutAction}><button className="btn btn-primary">Sign out and switch accounts</button>
          <input type="hidden" name="switchAdmin" value="yes" />
        </form>
      </section>
    );
  }
  if (user) redirect(next || (user.role === 'admin' ? '/admin' : '/account/profile'));

  return (
    <section className="shell py-16 lg:py-24">
      <div className="mx-auto max-w-md">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-sage/30 bg-sage-soft text-moss">
            <Flame className="h-6 w-6" />
          </span>
          <p className="eyebrow mt-6">Welcome back</p>
          <h1 className="font-display mt-3 text-3xl sm:text-4xl">{admin ? 'Admin sign in' : 'Log in to your account'}</h1>
          <p className="lede mt-3">{admin ? 'Use your administrator email and password to manage the shop.' : 'Track orders, keep your details, and check out faster.'}</p>
        </div>

        <div className="mt-9 rounded-xl border border-beige/90 bg-cream p-7 shadow-soft sm:p-9">
          <LoginForm error={messages.get(error ?? '')} next={next || undefined} />
        </div>

      </div>
    </section>
  );
}
