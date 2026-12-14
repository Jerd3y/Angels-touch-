import Link from 'next/link';
import type { Metadata } from 'next';
import { AlertTriangle, Boxes, Check, CircleSlash } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { prisma } from '@/lib/prisma';
import { money, productImageUrl, stockLabel } from '@/lib/format';
import { LOW_STOCK_THRESHOLD } from '@/lib/constants';
import { updateStockAction } from '@/lib/actions/admin';

export const metadata: Metadata = { title: 'Inventory · Admin' };

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ only?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const only = params.only === 'low' ? 'low' : 'all';

  const productsRaw = await prisma.product.findMany({
    where: { status: 'active' },
    include: {
      category: { select: { name: true, slug: true } },
      variants: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
    },
  });

  const products = productsRaw
    .map((product) => ({
      ...product,
      available: product.variants.length
        ? product.variants.reduce((sum, variant) => sum + variant.stock, 0)
        : product.stock,
    }))
    .sort(
      (a, b) =>
        a.available - b.available ||
        a.category.name.localeCompare(b.category.name) ||
        a.name.localeCompare(b.name),
    );

  const soldOut = products.filter((product) => product.available <= 0).length;
  const low = products.filter(
    (product) => product.available > 0 && product.available <= LOW_STOCK_THRESHOLD,
  ).length;
  const variantSoldOut = productsRaw.reduce(
    (sum, product) => sum + product.variants.filter((variant) => variant.stock <= 0).length,
    0,
  );

  const visible = only === 'low' ? products.filter((product) => product.available <= LOW_STOCK_THRESHOLD) : products;

  return (
    <>
      <AdminPageHeader title="Inventory" subtitle="Adjust stock and spot what is running low." action={null} />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {params.saved === 'stock' ? <AdminFlash tone="success">Stock updated.</AdminFlash> : null}

        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-blush/40 text-coffee shrink-0">
              <CircleSlash className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{soldOut}</span>
              <span className="block text-xs text-warmgray/60 mt-1">product(s) sold out</span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-amber-50 text-amber-700 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{low}</span>
              <span className="block text-xs text-warmgray/60 mt-1">
                at or below {LOW_STOCK_THRESHOLD} units
              </span>
            </span>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <span className="grid place-items-center w-11 h-11 rounded-full bg-ivory text-coffee shrink-0">
              <Boxes className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-display text-2xl leading-none">{variantSoldOut}</span>
              <span className="block text-xs text-warmgray/60 mt-1">option(s) sold out</span>
            </span>
          </div>
        </div>

        <div className="card p-4 mt-6 flex flex-wrap gap-2">
          <Link href="/admin/inventory" className={`chip ${only === 'all' ? 'is-active' : ''}`}>
            All products
          </Link>
          <Link href="/admin/inventory?only=low" className={`chip ${only === 'low' ? 'is-active' : ''}`}>
            Low stock only
          </Link>
        </div>

        <div className="space-y-5 mt-6">
          {visible.map((product) => {
            const label = stockLabel(product.available);
            const hasOptions = product.variants.length > 0;

            return (
              <div key={product.id} className="card p-6">
                <div className="flex flex-wrap items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={productImageUrl(product.image)}
                    alt=""
                    className="w-14 h-14 rounded-lg border border-beige/70 bg-white object-contain p-1"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="font-medium truncate hover:text-coffee transition"
                    >
                      {product.name}
                    </Link>
                    <p className="text-xs text-warmgray/60">
                      {product.category.name} ·{' '}
                      <span className={product.available <= 0 ? 'text-coffee' : ''}>{label.text}</span>
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <span className={`badge ${label.className}`}>{product.available}</span>
                    {hasOptions ? (
                      <span className="text-xs text-warmgray/60">stock lives on each option</span>
                    ) : (
                      <form action={updateStockAction} className="flex items-center gap-2">
                        <input type="hidden" name="kind" value="product" />
                        <input type="hidden" name="id" value={product.id} />
                        <label className="sr-only" htmlFor={`stock-${product.id}`}>
                          Stock for {product.name}
                        </label>
                        <input
                          id={`stock-${product.id}`}
                          name="stock"
                          type="number"
                          min={0}
                          step={1}
                          defaultValue={product.stock}
                          className="input !w-24 !py-2 text-sm"
                        />
                        <button type="submit" className="btn btn-outline btn-sm">
                          Save
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {hasOptions ? (
                  <ul className="mt-5 pt-5 border-t border-beige/60 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {product.variants.map((variant) => {
                      const variantLabel = stockLabel(variant.stock);
                      return (
                        <li key={variant.id} className="flex items-center gap-3">
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm truncate">{variant.label}</span>
                            <span
                              className={`block text-[11px] ${
                                variant.stock <= 0 ? 'text-coffee' : 'text-warmgray/60'
                              }`}
                            >
                              {variantLabel.text} · {money(variant.price)}
                            </span>
                          </span>
                          <form action={updateStockAction} className="flex items-center gap-2">
                            <input type="hidden" name="kind" value="variant" />
                            <input type="hidden" name="id" value={variant.id} />
                            <label className="sr-only" htmlFor={`variant-${variant.id}`}>
                              Stock for {variant.label}
                            </label>
                            <input
                              id={`variant-${variant.id}`}
                              name="stock"
                              type="number"
                              min={0}
                              step={1}
                              defaultValue={variant.stock}
                              className="input !w-20 !py-2 text-sm"
                            />
                            <button
                              type="submit"
                              className="btn btn-ghost btn-sm !px-2"
                              aria-label={`Save stock for ${variant.label}`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}

          {!visible.length ? (
            <p className="card p-12 text-center text-sm text-warmgray">Nothing to show in this view.</p>
          ) : null}
        </div>
      </main>
    </>
  );
}
