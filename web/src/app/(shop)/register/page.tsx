import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { History, Package, Star } from 'lucide-react';
import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Create an account' };

function safeNext(value: string | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) return '';
  return value;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  const user = await getCurrentUser();

  // A finished sign-up action has already created the session. Keeping the
  // page here lets the form show its success check before the client moves on.
  const afterAction = (await headers()).has('next-action');
  if (user && !afterAction) redirect(next || '/account/profile');

  return (
    <section className="shell py-16 lg:py-24">
      <div className="mx-auto grid max-w-5xl items-start gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="hidden lg:block">
          <p className="eyebrow eyebrow-line">Join the family</p>
          <h1 className="font-display mt-4 text-4xl leading-[1.1]">
            An account keeps every order in one place.
          </h1>
          <p className="lede mt-5">
            Track your candles and mugs, reorder favourites, and review the pieces you have brought home.
          </p>
          <ul className="mt-10 space-y-5">
            <li className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sage/30 bg-sage-soft text-moss">
                <Package className="h-4 w-4" />
              </span>
              <span className="text-sm text-warmgray">
                <strong className="block font-medium text-navy">Live order tracking</strong>
                Follow each step, from confirmed to delivered.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sage/30 bg-sage-soft text-moss">
                <History className="h-4 w-4" />
              </span>
              <span className="text-sm text-warmgray">
                <strong className="block font-medium text-navy">Order history</strong>
                Every receipt stays available for you.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sage/30 bg-sage-soft text-moss">
                <Star className="h-4 w-4" />
              </span>
              <span className="text-sm text-warmgray">
                <strong className="block font-medium text-navy">Share reviews</strong>
                Customers who bought a piece can review it.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-beige/90 bg-cream p-7 shadow-soft sm:p-9">
          <h2 className="font-display text-2xl">Create your account</h2>
          <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-warmgray/60">It takes less than a minute</p>
          <RegisterForm next={next || undefined} />
        </div>
      </div>
    </section>
  );
}
