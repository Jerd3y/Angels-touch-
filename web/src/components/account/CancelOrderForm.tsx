'use client';

import { X } from 'lucide-react';
import { cancelOrderAction } from '@/lib/actions/account';

export function CancelOrderForm({ orderNumber }: { orderNumber: string }) {
  return (
    <form
      action={cancelOrderAction}
      onSubmit={(event) => {
        if (!window.confirm('Cancel this order? This cannot be undone.')) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="order_number" value={orderNumber} />
      <button type="submit" className="btn btn-ghost btn-sm text-coffee">
        <X className="w-4 h-4" /> Cancel this order
      </button>
    </form>
  );
}
