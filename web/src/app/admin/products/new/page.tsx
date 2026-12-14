import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { ProductForm } from '@/components/admin/ProductForm';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = { title: 'New product · Admin' };

export default async function AdminNewProductPage() {
  const categories = await prisma.category.findMany({
    orderBy: { id: 'asc' },
    select: { id: true, name: true, slug: true },
  });

  return (
    <>
      <AdminPageHeader
        title="New product"
        subtitle="Add a scented candle or a ceramic mug to the storefront."
        action={null}
      />

      <main className="px-5 sm:px-8 py-7 pb-16">
        <ProductForm categories={categories} product={null} />
      </main>
    </>
  );
}
