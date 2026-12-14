import { redirect } from 'next/navigation';
import { Flame } from 'lucide-react';
import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Log in' };

function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) return '';
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const user = await getCurrentUser();

  if (user) redirect(next || (user.role === 'admin' ? '/admin' : '/account/profile'));

  return (
    <section className="shell py-16 lg:py-24">
      <div className="mx-auto max-w-md">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-sage/30 bg-sage-soft text-moss">
            <Flame className="h-6 w-6" />
          </span>
          <p className="eyebrow mt-6">Welcome back</p>
          <h1 className="font-display mt-3 text-3xl sm:text-4xl">Log in to your account</h1>
          <p className="lede mt-3">Track orders, keep your details, and check out faster.</p>
        </div>

        <div className="mt-9 rounded-xl border border-beige/90 bg-cream p-7 shadow-soft sm:p-9">
          <LoginForm next={next || undefined} />
        </div>

        <div className="mt-6 rounded-xl border border-beige/80 bg-ivory/70 p-6">
          <p className="text-[10px] uppercase tracking-[0.22em] text-coffee">Demo accounts</p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-warmgray">Customer</dt>
              <dd className="text-right">
                <code className="text-xs">demo@angelstouch.test</code>
                <br />
                <code className="text-xs">Demo@1234</code>
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-warmgray">Administrator</dt>
              <dd className="text-right">
                <code className="text-xs">admin@angelstouch.test</code>
                <br />
                <code className="text-xs">Admin@123</code>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
