'use client';

import { useActionState } from 'react';
import { Upload } from 'lucide-react';
import { submitPaymentProofAction, type PaymentProofState } from '@/lib/actions/payments';

export function PaymentProofForm({ orderNumber }: { orderNumber: string }) {
  const [state, action, pending] = useActionState<PaymentProofState, FormData>(submitPaymentProofAction, {});

  const errorFor = (field: string) => state.fieldErrors?.[field];

  return (
    <form action={action} className="mt-6 rounded-lg border border-beige bg-cream p-5">
      <input type="hidden" name="order_number" value={orderNumber} />

      <p className="text-sm font-medium">Upload your receipt</p>
      <p className="hint !mt-1">
        We check every receipt by hand. The reference number must match the screenshot.
      </p>

      {state.error ? (
        <div className="alert alert-error mt-4" role="alert">
          <p>{state.error}</p>
        </div>
      ) : null}

      <div className="field mt-5">
        <label htmlFor={`gcash_reference_${orderNumber}`} className="label">
          GCash reference number
        </label>
        <input
          id={`gcash_reference_${orderNumber}`}
          name="gcash_reference"
          className="input"
          inputMode="numeric"
          pattern="[0-9]*"
          minLength={6}
          maxLength={24}
          autoComplete="off"
          placeholder="e.g. 0123456789012"
          aria-invalid={errorFor('gcash_reference') ? 'true' : undefined}
          required
        />
        {errorFor('gcash_reference') ? <p className="error">{errorFor('gcash_reference')}</p> : null}
      </div>

      <div className="field">
        <label htmlFor={`receipt_${orderNumber}`} className="label">
          Receipt screenshot
        </label>
        <input
          id={`receipt_${orderNumber}`}
          name="receipt"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="input !py-2.5 file:mr-3 file:rounded-sm file:border-0 file:bg-ivory file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-navy"
          aria-invalid={errorFor('receipt') ? 'true' : undefined}
          required
        />
        {errorFor('receipt') ? (
          <p className="error">{errorFor('receipt')}</p>
        ) : (
          <p className="hint">JPG, PNG, WebP or GIF · up to 5 MB.</p>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-block mt-5" disabled={pending}>
        <Upload className="h-4 w-4" aria-hidden="true" />
        {pending ? 'Uploading…' : 'Submit receipt for verification'}
      </button>
    </form>
  );
}
