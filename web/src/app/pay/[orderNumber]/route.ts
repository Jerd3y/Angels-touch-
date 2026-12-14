import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/session';
import { siteOrigin, startOnlinePayment } from '@/lib/online-payments';
import { paymongoStatus } from '@/lib/paymongo';

export const dynamic = 'force-dynamic';

/**
 * Start (or restart) an online payment for an order.
 * Used by the "Complete payment" button on the order pages.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber: raw } = await params;
  const orderNumber = decodeURIComponent(raw);

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/order-confirmation?order=${orderNumber}`)}`);
  }

  if (!paymongoStatus().configured) {
    redirect(`/order-confirmation?order=${encodeURIComponent(orderNumber)}&payment=unavailable`);
  }

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      ...(user.role === 'admin' ? {} : { userId: user.id }),
    },
    select: { orderNumber: true, paymentMethod: true, paymentStatus: true },
  });

  const confirmation = `/order-confirmation?order=${encodeURIComponent(orderNumber)}`;
  if (!order) redirect('/account/orders');
  if (order.paymentStatus === 'paid') redirect(`${confirmation}&paid=1`);
  if (order.paymentMethod !== 'online') redirect(confirmation);

  const origin = await siteOrigin();
  const result = await startOnlinePayment(order.orderNumber, origin);
  if (!result.ok) redirect(`${confirmation}&payment=failed`);

  redirect(result.url);
}
