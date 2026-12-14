'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';
import { getCurrentUser } from '../session';
import { adjustOrderStock } from '../orders';
import { hitRateLimit, requestIp, tooManyAttempts } from '../rate-limit';
import { withPerf } from '../perf';

export type FormState = {
  success?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

async function updateProfileImpl(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account/profile');

  const fullName = String(formData.get('full_name') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();

  const fieldErrors: Record<string, string> = {};
  if (fullName.length < 2 || fullName.length > 120) fieldErrors.full_name = 'Please enter your full name.';
  if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) fieldErrors.phone = 'Please enter a valid contact number.';

  if (Object.keys(fieldErrors).length) return { fieldErrors };

  await prisma.user.update({
    where: { id: user.id },
    data: { fullName, phone: phone || null },
  });

  revalidatePath('/account/profile');
  revalidatePath('/', 'layout');
  return { success: 'Your details have been updated.' };
}

async function changePasswordImpl(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account/profile');

  const ip = await requestIp();
  const limit = hitRateLimit(`password-change:${user.id}:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) return { error: tooManyAttempts(limit.retryAfter) };

  const current = String(formData.get('current_password') ?? '');
  const next = String(formData.get('new_password') ?? '');
  const confirm = String(formData.get('password_confirm') ?? '');

  if (!(await bcrypt.compare(current, user.passwordHash))) {
    return { fieldErrors: { current_password: 'Your current password is not correct.' } };
  }
  if (next.length < 8) {
    return { fieldErrors: { new_password: 'Password must be at least 8 characters.' } };
  }
  if (next.length > 72) {
    return { fieldErrors: { new_password: 'Password must be 72 characters or fewer.' } };
  }
  if (next !== confirm) {
    return { fieldErrors: { password_confirm: 'Passwords do not match.' } };
  }
  if (await bcrypt.compare(next, user.passwordHash)) {
    return { fieldErrors: { new_password: 'Please choose a password you have not used here before.' } };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, 12) },
  });

  return { success: 'Your password has been changed.' };
}

async function cancelOrderImpl(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/account/orders');

  const orderNumber = String(formData.get('order_number') ?? '').trim();
  if (!orderNumber) redirect('/account/orders');

  const cancelled = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: number; status: string }>>`
      SELECT id, status FROM orders WHERE order_number = ${orderNumber} AND user_id = ${user.id} FOR UPDATE
    `;

    if (!rows.length || rows[0].status !== 'pending') return false;

    const orderId = rows[0].id;
    await tx.order.update({ where: { id: orderId }, data: { status: 'cancelled' } });
    await tx.orderStatusHistory.create({
      data: { orderId, status: 'cancelled', note: 'Cancelled by the customer.' },
    });
    await adjustOrderStock(tx, orderId, 1);

    return true;
  });

  revalidatePath('/account/orders');
  revalidatePath(`/account/orders/${orderNumber}`);
  redirect(
    `/account/orders/${encodeURIComponent(orderNumber)}?cancel=${cancelled ? 'done' : 'blocked'}`,
  );
}

async function submitReviewImpl(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const productId = Number(formData.get('product_id'));
  const rating = Number(formData.get('rating'));
  const comment = String(formData.get('comment') ?? '').trim();
  const slug = String(formData.get('slug') ?? '');
  const category = String(formData.get('category') ?? 'candles');
  const back = `/${category === 'mugs' ? 'mugs' : 'candles'}/${encodeURIComponent(slug)}`;

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(back)}`);
  }

  const ip = await requestIp();
  const limit = hitRateLimit(`review:${user.id}:${ip}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    redirect(`${back}?review=rate-limited#reviews`);
  }

  if (!Number.isInteger(productId) || productId <= 0 || rating < 1 || rating > 5 || comment.length < 10 || comment.length > 600) {
    redirect(`${back}?review=invalid#reviews`);
  }

  const purchased = await prisma.orderItem.count({
    where: {
      productId,
      order: { userId: user.id, status: { not: 'cancelled' } },
    },
  });
  if (!purchased) {
    redirect(`${back}?review=unverified#reviews`);
  }

  await prisma.review.upsert({
    where: { userId_productId: { userId: user.id, productId } },
    create: { userId: user.id, productId, rating, comment, isApproved: false },
    update: { rating, comment, isApproved: false },
  });

  revalidatePath(back);
  redirect(`${back}?review=submitted#reviews`);
}

export const updateProfileAction = withPerf('action:account.updateProfile', updateProfileImpl);
export const changePasswordAction = withPerf('action:account.changePassword', changePasswordImpl);
export const cancelOrderAction = withPerf('action:account.cancelOrder', cancelOrderImpl);
export const submitReviewAction = withPerf('action:account.submitReview', submitReviewImpl);
