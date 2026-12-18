import { handleCheckoutSessionPaid } from '@/lib/online-payments';
import { paymongoStatus, verifyPaymongoSignature } from '@/lib/paymongo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type WebhookEnvelope = {
  data?: {
    livemode?: boolean;
    type?: string;
    attributes?: {
      type?: string;
      livemode?: boolean;
      data?: unknown;
    };
    data?: unknown;
  };
};

/**
 * PayMongo webhook endpoint.
 * Register it in the PayMongo dashboard (Developers -> Webhooks) with the
 * `checkout_session.payment.paid` event. The endpoint secret goes into
 * PAYMONGO_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  const secret = (process.env.PAYMONGO_WEBHOOK_SECRET ?? '').trim();
  if (!secret || !paymongoStatus().configured) {
    return Json({ error: 'Webhook is not configured.' }, 503);
  }

  const rawBody = await request.text();
  const signature = request.headers.get('paymongo-signature');
  if (!verifyPaymongoSignature(rawBody, signature, secret)) {
    return Json({ error: 'Invalid signature.' }, 401);
  }

  let event: WebhookEnvelope;
  try {
    event = JSON.parse(rawBody) as WebhookEnvelope;
  } catch {
    return Json({ error: 'Invalid JSON.' }, 400);
  }

  const live = event?.data?.attributes?.livemode ?? event?.data?.livemode;
  if (live !== (paymongoStatus().mode === 'live')) return Json({ error: 'Mode mismatch.' }, 400);
  const type = event.data?.attributes?.type ?? event.data?.type ?? '';
  const session = event.data?.attributes?.data ?? event.data?.data;

  if (type === 'checkout_session.payment.paid') {
    try {
      await handleCheckoutSessionPaid(session);
    } catch {
      // A 500 makes PayMongo retry the delivery later.
      console.error('[paymongo] Webhook handling failed');
      return Json({ error: 'Could not record the payment.' }, 500);
    }
  }

  return Json({ received: true }, 200);
}

function Json(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
