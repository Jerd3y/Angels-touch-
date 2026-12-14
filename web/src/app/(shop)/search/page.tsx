import Link from 'next/link';
import { Search } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { catalogProducts, type CatalogFilters } from '@/lib/data';
import { SORT_OPTIONS } from '@/lib/constants';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Search' };

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = first(params.q).trim();
  const tabRaw = first(params.category);
  const tab = ['all', 'candles', 'mugs'].includes(tabRaw) ? tabRaw : 'all';
  const sortRaw = first(params.sort);
  const sort = ['price_asc', 'price_desc', 'newest', 'name_asc'].includes(sortRaw)
    ? (sortRaw as NonNullable<CatalogFilters['sort']>)
    : 'newest';
  const page = Math.max(1, Number(first(params.page)) || 1);

  const result = q
    ? await catalogProducts({ q, categorySlug: tab, sort, page, perPage: 12 })
    : { items: [], total: 0, page: 1, pages: 1, perPage: 12 };

  const tabs = [
    { value: 'all', label: 'All' },
    { value: 'candles', label: 'Candles' },
    { value: 'mugs', label: 'Mugs' },
  ];

  const tabHref = (value: string) => {
    const searchParams = new URLSearchParams();
    if (q) searchParams.set('q', q);
    if (value !== 'all') searchParams.set('category', value);
    if (sort !== 'newest') searchParams.set('sort', sort);
    const query = searchParams.toString();
    return `/search${query ? `?${query}` : ''}`;
  };

  const pageHref = (value: number) => {
    const searchParams = new URLSearchParams();
    if (q) searchParams.set('q', q);
    if (tab !== 'all') searchParams.set('category', tab);
    if (sort !== 'newest') searchParams.set('sort', sort);
    searchParams.set('page', String(value));
    return `/search?${searchParams.toString()}`;
  };

  return (
    <>
      <section className="border-b border-beige/60 paper">
        <div className="shell pt-12 pb-8 lg:pt-16">
          <p className="eyebrow eyebrow-line">Search</p>
          <h1 className="font-display mt-4 text-4xl leading-[1.08] sm:text-5xl">
            {q ? `Results for “${q}”` : 'Find something lovely'}
          </h1>
          <p className="lede mt-4 max-w-2xl">
            Search across both collections — candles and mugs stay separate, but your search can look in both at once.
          </p>

          <form method="get" action="/search" className="mt-8 rounded-xl border border-beige/90 bg-cream p-5 shadow-soft sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray/50" />
                <input
                  type="search"
                  name="q"
                  className="input !pl-11"
                  placeholder="Search candles, mugs, scents, designs…"
                  defaultValue={q}
                  autoFocus={!q}
                />
              </div>
              <select name="category" className="select sm:!w-auto" defaultValue={tab} aria-label="Collection">
                <option value="all">All collections</option>
                <option value="candles">Candles</option>
                <option value="mugs">Mugs</option>
              </select>
              <select name="sort" className="select sm:!w-auto" defaultValue={sort} aria-label="Sort">
                {Object.entries(SORT_OPTIONS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary">Search</button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {tabs.map((item) => (
              <Link key={item.value} href={tabHref(item.value)} className={`chip ${tab === item.value ? 'is-active' : ''}`}>
                {item.label}
              </Link>
            ))}
            {q ? (
              <span className="ml-auto text-[10px] uppercase tracking-[0.16em] text-warmgray/60">
                {result.total} result{result.total === 1 ? '' : 's'}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="shell pb-20 pt-10 lg:pb-28">
        {!q ? (
          <div className="rounded-xl border border-beige/90 bg-cream p-12 text-center shadow-soft">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ivory text-coffee">
              <Search className="h-7 w-7" />
            </span>
            <h2 className="font-display mt-6 text-2xl">Start typing to search</h2>
            <p className="lede mx-auto mt-3 max-w-md">
              Try “ocean”, “vanilla”, “cat”, or “minimalist”. You can also browse the{' '}
              <Link href="/candles" className="underline">candle collection</Link> or the{' '}
              <Link href="/mugs" className="underline">mug collection</Link>.
            </p>
          </div>
        ) : !result.items.length ? (
          <div className="rounded-xl border border-beige/90 bg-cream p-12 text-center shadow-soft">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ivory text-coffee">
              <Search className="h-7 w-7" />
            </span>
            <h2 className="font-display mt-6 text-2xl">No matches for “{q}”</h2>
            <p className="lede mx-auto mt-3 max-w-md">Try a shorter word, a scent family, or a design name.</p>
            <Link href="/search" className="btn btn-primary mt-8">Clear search</Link>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  returnTo={`/search?q=${encodeURIComponent(q)}`}
                  index={index}
                />
              ))}
            </div>

            {result.pages > 1 ? (
              <nav className="mt-14 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
                {Array.from({ length: result.pages }, (_, index) => index + 1).map((pageNumber) => (
                  <Link
                    key={pageNumber}
                    href={pageHref(pageNumber)}
                    className={`btn btn-sm w-10 !px-0 ${pageNumber === result.page ? 'btn-primary' : 'btn-ghost'}`}
                    aria-current={pageNumber === result.page ? 'page' : undefined}
                  >
                    {pageNumber}
                  </Link>
                ))}
              </nav>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
