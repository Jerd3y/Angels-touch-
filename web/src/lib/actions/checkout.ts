'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '../session';
import { getCartSummary, writeCart } from '../cart';
import { placeOrder } from '../orders';
import { gcashDetails } from '../payments';
import { paymongoStatus } from '../paymongo';
import { siteOrigin, startOnlinePayment } from '../online-payments';
import { hitRateLimit, requestIp, tooManyAttempts } from '../rate-limit';
import { withPerf } from '../perf';

export type CheckoutState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

async function placeOrderImpl(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login?next=/checkout');
  }

  const ip = await requestIp();
  const limit = hitRateLimit(`checkout:${user.id}:${ip}`, 12, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: tooManyAttempts(limit.retryAfter) };
  }

  const fullName = String(formData.get('full_name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const phone = String(formData.get('phone') ?? '').trim();
  const deliveryAddress = String(formData.get('delivery_address') ?? '').trim();
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 500);
  const paymentMethodRaw = String(formData.get('payment_method') ?? 'cod');
  const paymentMethod: 'cod' | 'gcash' | 'online' =
    paymentMethodRaw === 'gcash' ? 'gcash' : paymentMethodRaw === 'online' ? 'online' : 'cod';

  const fieldErrors: Record<string, string> = {};
  if (fullName.length < 2 || fullName.length > 120) {
    fieldErrors.full_name = 'Please enter the recipient’s full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    fieldErrors.email = 'Please enter a valid email address.';
  }
  if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
    fieldErrors.phone = 'Please enter a valid contact number (7–20 digits).';
  }
  if (deliveryAddress.length < 10 || deliveryAddress.length > 500) {
    fieldErrors.delivery_address = 'Please enter a complete delivery address.';
  }
  if (paymentMethod === 'gcash' && !gcashDetails().configured) {
    fieldErrors.payment_method = 'GCash is not available right now. Please choose Cash on Delivery.';
  }
  if (paymentMethod === 'online' && !paymongoStatus().configured) {
    fieldErrors.payment_method = 'Online payment is not available right now. Please choose Cash on Delivery.';
  }

  if (Object.keys(fieldErrors).length) {
    return { fieldErrors };
  }

  const { items, totals } = await getCartSummary();

  if (!items.length) {
    return { error: 'Your cart is empty. Add something you love first.' };
  }
  if (totals.problems > 0) {
    return { error: 'Some items in your cart need attention. Please review your cart before checking out.' };
  }

  const result = await placeOrder(
    user.id,
    { fullName, email, phone, deliveryAddress, notes, paymentMethod },
    items,
  );

  if (!result.ok) {
    return { error: result.message };
  }

  await writeCart({});
  revalidatePath('/', 'layout');

  if (paymentMethod === 'online') {
    const origin = await siteOrigin();
    const start = await startOnlinePayment(result.orderNumber, origin);
    if (!start.ok) {
      redirect(`/order-confirmation?order=${encodeURIComponent(result.orderNumber)}&payment=failed`);
    }
    redirect(start.url);
  }

  redirect(`/order-confirmation?order=${encodeURIComponent(result.orderNumber)}`);
}

const submitOrder = withPerf('action:checkout.place', placeOrderImpl);

export async function placeOrderAction(state: CheckoutState, formData: FormData) {
  return submitOrder(state, formData);
}
