'use server';

import { redirect } from 'next/navigation';
import { prisma } from '../prisma';
import { hitRateLimit, requestIp } from '../rate-limit';

function safeReturn(value: FormDataEntryValue | null): string {
  const target = typeof value === 'string' ? value : '';
  if (!target.startsWith('/') || target.startsWith('//') || target.includes('://')) return '/';
  if (target.includes('..') || /[\\\u0000-\u001f]/.test(target)) return '/';
  return target;
}

export async function subscribeNewsletterAction(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 160);
  const back = safeReturn(formData.get('redirect_to'));

  const ip = await requestIp();
  const limit = hitRateLimit(`newsletter:${ip}`, 8, 60 * 60 * 1000);
  if (!limit.allowed) redirect(`${back}?newsletter=rate-limited#newsletter`);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect(`${back}?newsletter=invalid#newsletter`);
  }

  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (existing) {
    redirect(`${back}?newsletter=exists#newsletter`);
  }

  await prisma.newsletterSubscriber.create({ data: { email } });
  redirect(`${back}?newsletter=ok#newsletter`);
}

export async function contactAction(formData: FormData): Promise<void> {
  const name = String(formData.get('name') ?? '').trim().slice(0, 120);
  const email = String(formData.get('email') ?? '').trim().toLowerCase().slice(0, 160);
  const subject = String(formData.get('subject') ?? '').trim().slice(0, 160);
  const message = String(formData.get('message') ?? '').trim().slice(0, 5000);

  const ip = await requestIp();
  const limit = hitRateLimit(`contact:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    redirect('/contact?status=rate-limited#contact-form');
  }

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || message.length < 10) {
    redirect('/contact?status=invalid#contact-form');
  }

  await prisma.contactMessage.create({
    data: { name, email, subject, message },
  });

  redirect('/contact?status=sent#contact-form');
}
