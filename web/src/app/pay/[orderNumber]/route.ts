
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/session';
import { siteOrigin, startOnlinePayment } from '@/lib/online-payments';
import { paymongoStatus } from '@/lib/paymongo';

export const dynamic = 'force-dynamic';

/**
 * Start (or restart) an online payment for an order.
 * Used by the "Complete payment" button on the order pages.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderNumber: string }> },
) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const { orderNumber } = await params;
  const go = (url: string) => new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store' } });

  const user = await getCurrentUser();
  if (!user) {
    return go(`/login?next=${encodeURIComponent(`/order-confirmation?order=${orderNumber}`)}`);
  }

  if (!paymongoStatus().configured) {
    return go(`/order-confirmation?order=${encodeURIComponent(orderNumber)}&payment=unavailable`);
  }

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      userId: user.id,
    },
    select: { orderNumber: true, paymentMethod: true, paymentStatus: true },
  });

  const confirmation = `/order-confirmation?order=${encodeURIComponent(orderNumber)}`;
  if (!order) return go('/account/orders');
  if (order.paymentStatus === 'paid') return go(`${confirmation}&paid=1`);
  if (order.paymentMethod !== 'online') return go(confirmation);

  const origin = await siteOrigin();
  const result = await startOnlinePayment(order.orderNumber, origin);
  if (!result.ok) return go(`${confirmation}&payment=failed`);

  return go(result.url);
}
