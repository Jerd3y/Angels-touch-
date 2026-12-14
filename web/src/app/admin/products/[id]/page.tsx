import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArrowLeft, Archive, ArchiveRestore, ExternalLink, Trash2 } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ConfirmForm } from '@/components/admin/ConfirmForm';
import { ProductForm } from '@/components/admin/ProductForm';
import { prisma } from '@/lib/prisma';
import { deleteProductAction, toggleProductArchiveAction } from '@/lib/actions/admin';

export const metadata: Metadata = { title: 'Edit product · Admin' };

export default async function AdminEditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; notice?: string }>;
}) {
  const { id } = await params;
  const { saved, notice } = await searchParams;
  const productId = Number(id);

  if (!Number.isFinite(productId) || productId <= 0) {
    redirect('/admin/products?notice=missing');
  }

  const [categories, product] = await Promise.all([
    prisma.category.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true, slug: true },
    }),
    prisma.product.findUnique({
      where: { id: productId },
      include: {
        category: true,
        variants: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        candleDetails: true,
        mugDetails: true,
      },
    }),
  ]);

  if (!product) redirect('/admin/products?notice=missing');

  const flash =
    saved === 'product'
      ? { tone: 'success' as const, message: 'Product saved. The storefront is up to date.' }
      : saved === 'gallery'
        ? { tone: 'success' as const, message: 'Gallery image removed.' }
        : saved === 'archive'
          ? {
              tone: 'success' as const,
              message:
                product.status === 'active'
                  ? 'Product is live in the storefront again.'
                  : 'Product hidden from the storefront.',
            }
          : notice === 'ordered'
            ? {
                tone: 'error' as const,
                message:
                  'That product appears in past orders, so it cannot be deleted. Hide it from the storefront instead.',
              }
            : notice === 'missing'
              ? { tone: 'error' as const, message: 'That product no longer exists.' }
              : null;

  return (
    <>
      <AdminPageHeader
        title={product.name}
        subtitle="Update the details, options, images and visibility."
        action={
          <Link
            href={`/${product.category.slug}/${product.slug}`}
            target="_blank"
            rel="noopener"
            className="btn btn-outline btn-sm"
          >
            <ExternalLink className="w-4 h-4" />
            <span className="hidden sm:inline">View product</span>
          </Link>
        }
      />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {flash ? <AdminFlash tone={flash.tone}>{flash.message}</AdminFlash> : null}

        <Link
          href="/admin/products"
          className={`text-[11px] uppercase tracking-[0.18em] text-coffee hover:underline inline-flex items-center gap-2 ${
            flash ? 'mt-5' : ''
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All products
        </Link>

        <div className="mt-6">
          <ProductForm
            categories={categories}
            product={{
              id: product.id,
              categoryId: product.categoryId,
              name: product.name,
              slug: product.slug,
              shortDescription: product.shortDescription,
              description: product.description,
              price: String(product.price),
              stock: product.stock,
              image: product.image,
              scentFamily: product.scentFamily,
              design: product.design,
              status: product.status,
              isFeatured: product.isFeatured,
              isBestSeller: product.isBestSeller,
              variants: product.variants.map((variant) => ({
                id: variant.id,
                label: variant.label,
                price: String(variant.price),
                stock: variant.stock,
                isDefault: variant.isDefault,
              })),
              images: product.images.map((image) => ({ id: image.id, image: image.image })),
              candleDetails: product.candleDetails
                ? {
                    scentProfile: product.candleDetails.scentProfile,
                    topNotes: product.candleDetails.topNotes,
                    heartNotes: product.candleDetails.heartNotes,
                    baseNotes: product.candleDetails.baseNotes,
                    burnTime: product.candleDetails.burnTime,
                    waxType: product.candleDetails.waxType,
                  }
                : null,
              mugDetails: product.mugDetails
                ? {
                    design: product.mugDetails.design,
                    mugColor: product.mugDetails.mugColor,
                    capacity: product.mugDetails.capacity,
                    material: product.mugDetails.material,
                    dishwasherSafe: product.mugDetails.dishwasherSafe,
                  }
                : null,
            }}
          />
        </div>

        <div className="card p-6 mt-8 border-red-100">
          <h2 className="font-display text-lg">Danger zone</h2>
          <p className="text-xs text-warmgray/60 mt-2">
            Hiding a product removes it from the storefront without losing its details or order history.
          </p>

          <div className="flex flex-wrap gap-3 mt-5">
            <form action={toggleProductArchiveAction}>
              <input type="hidden" name="product_id" value={product.id} />
              <button type="submit" className="btn btn-outline btn-sm">
                {product.status === 'active' ? (
                  <>
                    <Archive className="w-4 h-4" /> Hide from storefront
                  </>
                ) : (
                  <>
                    <ArchiveRestore className="w-4 h-4" /> Publish to storefront
                  </>
                )}
              </button>
            </form>

            <ConfirmForm
              action={deleteProductAction}
              confirmMessage={`Delete ${product.name} for good? This cannot be undone.`}
            >
              <input type="hidden" name="product_id" value={product.id} />
              <button type="submit" className="btn btn-ghost btn-sm text-red-700">
                <Trash2 className="w-4 h-4" /> Delete product
              </button>
            </ConfirmForm>
          </div>
          <p className="hint mt-3">Products that appear in past orders cannot be deleted — hide them instead.</p>
        </div>
      </main>
    </>
  );
}
