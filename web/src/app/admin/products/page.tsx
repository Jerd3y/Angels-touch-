import Link from 'next/link';
import type { Metadata } from 'next';
import type { Prisma } from '@prisma/client';
import { ChevronLeft, ChevronRight, ExternalLink, Pencil, Search } from 'lucide-react';
import { AdminFlash } from '@/components/admin/AdminFlash';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { prisma } from '@/lib/prisma';
import { money, productImageUrl, stockLabel } from '@/lib/format';

export const metadata: Metadata = { title: 'Products · Admin' };

const PER_PAGE = 10;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; status?: string; q?: string; page?: string; notice?: string }>;
}) {
  const params = await searchParams;

  const categories = await prisma.category.findMany({ orderBy: { id: 'asc' } });
  const validSlugs = categories.map((category) => category.slug);
  const categorySlug = params.category && validSlugs.includes(params.category) ? params.category : '';
  const status = params.status === 'inactive' ? 'inactive' : 'active';
  const query = (params.q ?? '').trim();

  const where: Prisma.ProductWhereInput = {
    status,
    ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' as const } },
            { slug: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (Math.max(1, Number(params.page) || 1) - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { category: true, variants: { select: { stock: true } } },
    }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, Number(params.page) || 1), pages);

  const linkFor = (nextCategory: string) => {
    const search = new URLSearchParams();
    if (nextCategory) search.set('category', nextCategory);
    if (status === 'inactive') search.set('status', 'inactive');
    if (query) search.set('q', query);
    const suffix = search.toString();
    return `/admin/products${suffix ? `?${suffix}` : ''}`;
  };

  const pageUrl = (target: number) => {
    const search = new URLSearchParams();
    if (categorySlug) search.set('category', categorySlug);
    if (status === 'inactive') search.set('status', 'inactive');
    if (query) search.set('q', query);
    if (target > 1) search.set('page', String(target));
    const suffix = search.toString();
    return `/admin/products${suffix ? `?${suffix}` : ''}`;
  };

  return (
    <>
      <AdminPageHeader title="Products" subtitle="Scented candles and ceramic mugs, kept in two separate aisles." />

      <main className="px-5 sm:px-8 py-7 pb-16">
        {params.notice === 'deleted' ? <AdminFlash tone="success">Product deleted.</AdminFlash> : null}
        {params.notice === 'ordered' ? (
          <AdminFlash tone="error">
            That product has been ordered before, so it cannot be deleted. Archive it instead.
          </AdminFlash>
        ) : null}
        {params.notice === 'missing' ? <AdminFlash tone="error">That product no longer exists.</AdminFlash> : null}

        <div className={`card p-4 flex flex-wrap gap-3 items-center ${params.notice ? 'mt-5' : ''}`}>
          <div className="flex gap-2">
            <Link href={linkFor('')} className={`chip ${categorySlug === '' ? 'is-active' : ''}`}>
              All
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                href={linkFor(category.slug)}
                className={`chip ${categorySlug === category.slug ? 'is-active' : ''}`}
              >
                {category.name}
              </Link>
            ))}
          </div>

          <form action="/admin/products" method="get" className="ml-auto flex flex-wrap gap-3 items-center">
            <input type="hidden" name="category" value={categorySlug} />
            <div className="search-input min-w-[200px]">
              <Search className="w-4 h-4 text-warmgray/60" />
              <input type="search" name="q" defaultValue={query} placeholder="Search products" aria-label="Search products" suppressHydrationWarning />
            </div>
            <label className="sr-only" htmlFor="status">
              Visibility
            </label>
            <select id="status" name="status" className="select !w-auto" defaultValue={status}>
              <option value="active">Visible</option>
              <option value="inactive">Hidden</option>
            </select>
            <button type="submit" className="btn btn-outline btn-sm">
              Apply
            </button>
          </form>
        </div>

        <p className="text-xs text-warmgray/60 mt-4">{total} product(s) in this view.</p>

        <div className="card overflow-hidden mt-3">
          {!rows.length ? (
            <p className="p-12 text-center text-sm text-warmgray">
              No products here yet. Use “New product” to add one.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-warmgray/60 border-b border-beige/60">
                    <th className="px-5 py-3 font-medium">Product</th>
                    <th className="px-5 py-3 font-medium">Collection</th>
                    <th className="px-5 py-3 font-medium">Price</th>
                    <th className="px-5 py-3 font-medium">Stock</th>
                    <th className="px-5 py-3 font-medium">State</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-beige/50">
                  {rows.map((product) => {
                    const available = product.variants.length
                      ? product.variants.reduce((sum, variant) => sum + variant.stock, 0)
                      : product.stock;
                    const stock = stockLabel(available);
                    const variantCount = product.variants.length;

                    return (
                      <tr key={product.id} className="hover:bg-ivory/40 transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={productImageUrl(product.image)}
                              alt=""
                              className="w-12 h-12 rounded-lg border border-beige/70 bg-white object-contain p-1"
                              loading="lazy"
                            />
                            <span className="min-w-0">
                              <span className="block font-medium truncate">{product.name}</span>
                              <span className="block text-xs text-warmgray/60 truncate">{product.slug}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`badge ${
                              product.category.slug === 'candles'
                                ? 'bg-beige/60 text-navy border-beige'
                                : 'bg-blush/40 text-navy border-blush'
                            }`}
                          >
                            {product.category.name}
                          </span>
                          {variantCount > 0 ? (
                            <span className="block text-[11px] text-warmgray/60 mt-1">{variantCount} options</span>
                          ) : null}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {money(product.price)}
                          {variantCount > 0 ? <span className="block text-[11px] text-warmgray/60">from</span> : null}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`badge ${stock.className}`}>{available}</span>
                        </td>
                        <td className="px-5 py-4">
                          {product.status === 'active' ? (
                            <span className="badge bg-emerald-50 text-emerald-700 border-emerald-200">Live</span>
                          ) : (
                            <span className="badge bg-ivory text-warmgray border-beige">Hidden</span>
                          )}
                          {product.isFeatured ? (
                            <span className="block text-[11px] text-coffee mt-1">Featured</span>
                          ) : null}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5 justify-end">
                            <Link
                              href={`/${product.category.slug}/${product.slug}`}
                              target="_blank"
                              rel="noopener"
                              className="btn btn-ghost btn-sm"
                              title="View on the storefront"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <Link href={`/admin/products/${product.id}`} className="btn btn-outline btn-sm">
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pages > 1 ? (
          <nav className="flex flex-wrap items-center justify-center gap-2 mt-8" aria-label="Pagination">
            <Link
              href={pageUrl(Math.max(1, page - 1))}
              className={`btn btn-ghost btn-sm ${page === 1 ? 'pointer-events-none opacity-40' : ''}`}
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>
            {Array.from({ length: pages }, (_, index) => index + 1).map((target) => (
              <Link
                key={target}
                href={pageUrl(target)}
                className={`btn btn-sm w-10 !px-0 ${target === page ? 'btn-primary' : 'btn-ghost'}`}
                aria-current={target === page ? 'page' : undefined}
              >
                {target}
              </Link>
            ))}
            <Link
              href={pageUrl(Math.min(pages, page + 1))}
              className={`btn btn-ghost btn-sm ${page === pages ? 'pointer-events-none opacity-40' : ''}`}
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>
          </nav>
        ) : null}
      </main>
    </>
  );
}
