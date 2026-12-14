'use client';

import { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { addToCartAction } from '@/lib/actions/cart';
import { money } from '@/lib/format';
import { SubmitButton } from './SubmitButton';

export type PurchaseVariant = {
  id: number;
  label: string;
  price: number;
  stock: number;
  isDefault: boolean;
};

export function ProductPurchasePanel({
  productId,
  basePrice,
  totalStock,
  variants,
  returnTo,
}: {
  productId: number;
  basePrice: number;
  totalStock: number;
  variants: PurchaseVariant[];
  returnTo: string;
}) {
  const initial = useMemo(() => {
    if (!variants.length) return null;
    return variants.find((variant) => variant.isDefault && variant.stock > 0) ??
      variants.find((variant) => variant.stock > 0) ??
      variants[0];
  }, [variants]);

  const [selectedId, setSelectedId] = useState<number | null>(initial?.id ?? null);
  const [quantity, setQuantity] = useState(1);

  const selected = variants.find((variant) => variant.id === selectedId) ?? null;
  const price = selected ? selected.price : basePrice;
  const available = selected ? selected.stock : totalStock;
  const soldOut = available <= 0;
  const maxQuantity = Math.max(1, available);

  const setQty = (value: number) => setQuantity(Math.min(Math.max(1, value), maxQuantity));

  return (
    <form action={addToCartAction} className="mt-8 border-t border-beige/80 pt-7">
      <input type="hidden" name="product_id" value={productId} />
      <input type="hidden" name="return_to" value={returnTo} />
      {selected ? <input type="hidden" name="variant_id" value={selected.id} /> : null}
      <input type="hidden" name="quantity" value={quantity} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="font-display text-[2.2rem] leading-none">{money(price)}</p>
        <p
          className={`inline-flex items-center gap-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${
            soldOut ? 'text-warmgray/60' : available <= 5 ? 'text-coffee' : 'text-moss'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${soldOut ? 'bg-beige' : available <= 5 ? 'bg-coffee' : 'bg-sage'}`}
            aria-hidden
          />
          {soldOut ? 'Sold out' : available <= 5 ? `Only ${available} left` : 'In stock — ready to ship'}
        </p>
      </div>

      {variants.length ? (
        <div className="mt-7">
          <span className="label">Choose an option</span>
          <div className="flex flex-wrap gap-2.5">
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className="size-pill"
                aria-pressed={selected?.id === variant.id}
                disabled={variant.stock <= 0}
                onClick={() => {
                  setSelectedId(variant.id);
                  setQuantity((current) => Math.min(current, Math.max(1, variant.stock)));
                }}
              >
                <span className="block text-sm font-medium">{variant.label}</span>
                <span className="mt-0.5 block text-[11px] text-coffee">{money(variant.price)}</span>
                <span className="mt-0.5 block text-[10px] text-warmgray/70">
                  {variant.stock > 0 ? `${variant.stock} available` : 'Sold out'}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty(quantity - 1)} disabled={soldOut || quantity <= 1} aria-label="Decrease quantity">
            <Minus className="w-4 h-4" />
          </button>
          <input
            type="number"
            min={1}
            max={maxQuantity}
            value={quantity}
            onChange={(event) => setQty(Number(event.target.value) || 1)}
            aria-label="Quantity"
          />
          <button type="button" onClick={() => setQty(quantity + 1)} disabled={soldOut || quantity >= maxQuantity} aria-label="Increase quantity">
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <SubmitButton
          className="btn btn-primary btn-lg min-w-0 flex-1 basis-40 sm:flex-none sm:basis-auto sm:min-w-[15rem]"
          disabled={soldOut}
          pendingLabel="Adding…"
        >
          <ShoppingBag className="w-4 h-4" /> {soldOut ? 'Sold out' : 'Add to cart'}
        </SubmitButton>
      </div>

      <p className="hint mt-4">
        Pay online, GCash or cash on delivery · Complimentary delivery over {money(1500)}
      </p>
    </form>
  );
}
