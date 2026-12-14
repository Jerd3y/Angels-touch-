import Link from 'next/link';
import { BadgeCheck, Clock3, Copy, ShieldCheck, TriangleAlert } from 'lucide-react';
import { PaymentProofForm } from './PaymentProofForm';
import { formatDate, money, paymentStatusBadge, paymentStatusLabel } from '@/lib/format';
import { gcashDetails } from '@/lib/payments';

type ProofSummary = {
  id: number;
  gcashReference: string;
  createdAt: Date;
  decision: string;
  reviewNote: string | null;
};

export function GcashPaymentPanel({
  orderNumber,
  total,
  paymentStatus,
  latestProof,
}: {
  orderNumber: string;
  total: number | string | { toString(): string };
  paymentStatus: string;
  latestProof?: ProofSummary | null;
}) {
  const gcash = gcashDetails();
  const paid = paymentStatus === 'paid';
  const verifying = paymentStatus === 'awaiting_verification';
  const rejected = latestProof?.decision === 'rejected';

  return (
    <section id="payment" className="card scroll-mt-28 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl">GCash payment</h2>
        <span className={`badge ${paymentStatusBadge(paymentStatus)}`}>{paymentStatusLabel(paymentStatus)}</span>
      </div>

      <dl className="mt-4 flex items-baseline justify-between gap-3 rounded-lg bg-ivory/70 px-4 py-3">
        <dt className="text-[11px] uppercase tracking-[0.14em] text-warmgray/70">Amount due</dt>
        <dd className="font-display text-2xl">{money(total)}</dd>
      </dl>

      {paid ? (
        <div className="alert alert-success mt-5" role="status">
          <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p>Payment received and verified. Thank you — we are preparing your order.</p>
        </div>
      ) : verifying ? (
        <div className="alert alert-info mt-5" role="status">
          <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p>Receipt received. We are checking it against our GCash records.</p>
            {latestProof ? (
              <p className="mt-1.5 text-xs">
                Ref <span className="font-medium">{latestProof.gcashReference}</span> · submitted{' '}
                {formatDate(latestProof.createdAt, true)}
                {' · '}
                <Link href={`/proof/${latestProof.id}`} target="_blank" className="underline">
                  view receipt
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          {rejected ? (
            <div className="alert alert-warn mt-5" role="alert">
              <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                We could not verify your last receipt
                {latestProof?.reviewNote ? `: ${latestProof.reviewNote}` : '.'} Please upload a new one below.
              </p>
            </div>
          ) : null}

          {!gcash.configured ? (
            <div className="alert alert-error mt-5" role="alert">
              <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p>GCash is not available right now. Please contact the studio for another way to pay.</p>
            </div>
          ) : (
            <>
              <ol className="mt-5 space-y-4 text-sm text-warmgray">
                <li className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-medium text-ivory">
                    1
                  </span>
                  <span>
                    Open GCash and choose <strong className="text-navy">Send Money → GCash</strong>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-medium text-ivory">
                    2
                  </span>
                  <span>
                    Send <strong className="text-navy">{money(total)}</strong> to:
                    <span className="mt-2 block rounded-lg border border-beige bg-cream px-4 py-3">
                      <span className="block text-[10px] uppercase tracking-[0.16em] text-warmgray/60">Account name</span>
                      <span className="block font-medium text-navy">{gcash.name}</span>
                      <span className="mt-2 block text-[10px] uppercase tracking-[0.16em] text-warmgray/60">GCash number</span>
                      <span className="block font-display text-xl text-navy">{gcash.number}</span>
                      {gcash.qrImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={gcash.qrImage}
                          alt="GCash QR code"
                          className="mt-3 h-40 w-40 rounded-lg border border-beige bg-white object-contain p-2"
                        />
                      ) : null}
                    </span>
                    <span className="mt-2 flex items-start gap-2 text-xs">
                      <Copy className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Use <strong className="text-navy">{orderNumber}</strong> as the message / reference so we can
                        match your payment.
                      </span>
                    </span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-medium text-ivory">
                    3
                  </span>
                  <span>Screenshot the GCash receipt and upload it here with its reference number.</span>
                </li>
              </ol>

              <PaymentProofForm orderNumber={orderNumber} />

              <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-warmgray/70">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  We never ask for your GCash MPIN, OTP or password. Only send money to the number shown above, and keep
                  your receipt until the order arrives.
                </span>
              </p>
            </>
          )}
        </>
      )}

      {paymentStatus === 'refunded' ? (
        <div className="alert alert-info mt-5" role="status">
          <p>This payment was refunded. Please allow 3–5 banking days for it to appear.</p>
        </div>
      ) : null}
    </section>
  );
}
