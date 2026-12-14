import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight, Coffee, Flame, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from './ProductCard';
import {
  catalogFacets,
  catalogProducts,
  getCategoryCached,
  getSectionImages,
  type CatalogFilters,
} from '@/lib/data';
import { PRODUCTS_PER_PAGE, SORT_OPTIONS } from '@/lib/constants';
import { money, productImageUrl } from '@/lib/format';

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function many(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

function buildQuery(params: Record<string, string | string[] | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '' || value === 0) continue;
    if (Array.isArray(value)) {
      for (const item of value) if (item) search.append(key, item);
    } else {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export async function CatalogPage({
  categorySlug,
  searchParams,
}: {
  categorySlug: string;
  searchParams: SearchParams;
}) {
  const category = await getCategoryCached(categorySlug);
  if (!category) notFound();

  const isCandles = categorySlug === 'candles';
  const groupColumn = isCandles ? 'scent_family' : 'design';
  const groupLabel = isCandles ? 'Scent category' : 'Mug design';

  const q = first(searchParams.q).trim();
  const minPrice = Number(first(searchParams.min_price)) || 0;
  const maxPrice = Number(first(searchParams.max_price)) || 0;
  const availabilityRaw = first(searchParams.availability);
  const availability = availabilityRaw === 'in_stock' || availabilityRaw === 'out_of_stock' ? availabilityRaw : '';
  const groups = many(searchParams.group).filter(Boolean);
  const sortRaw = first(searchParams.sort);
  const sort = ['price_asc', 'price_desc', 'newest', 'name_asc'].includes(sortRaw)
    ? (sortRaw as CatalogFilters['sort'])
    : 'newest';
  const page = Math.max(1, Number(first(searchParams.page)) || 1);

  const filters: CatalogFilters = {
    q,
    categorySlug,
    minPrice,
    maxPrice,
    availability,
    groups,
    groupColumn,
    sort,
    page,
    perPage: PRODUCTS_PER_PAGE,
  };

  const [facets, result, sectionImages] = await Promise.all([
    catalogFacets(category.id, groupColumn),
    catalogProducts(filters),
    getSectionImages(),
  ]);
  const bounds = { min: facets.min, max: facets.max };
  const options = facets.groups;

  const hasFilters = q !== '' || minPrice > 0 || maxPrice > 0 || availability !== '' || groups.length > 0;
  const returnTo = `/${categorySlug}${buildQuery({ q, min_price: minPrice || undefined, max_price: maxPrice || undefined, availability, group: groups, sort: sort !== 'newest' ? sort : undefined, page: page > 1 ? page : undefined })}`;

  const without = (key: string, value?: string) => {
    const params: Record<string, string | string[] | number | undefined> = {
      q,
      min_price: minPrice || undefined,
      max_price: maxPrice || undefined,
      availability,
      group: groups.length ? groups : undefined,
      sort: sort !== 'newest' ? sort : undefined,
    };
    if (key === 'group' && value) {
      const remaining = groups.filter((group) => group !== value);
      params.group = remaining.length ? remaining : undefined;
    }
    delete params[key];
    return `/${categorySlug}${buildQuery(params)}`;
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-beige/70 paper">
        <div className="shell pt-8 pb-12 lg:pb-16">
          <nav
            className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-warmgray/60"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="transition hover:text-coffee">Home</Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-coffee">{category.name}</span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-6 mt-8">
            <div className="max-w-2xl">
              <p className="eyebrow eyebrow-line">{isCandles ? 'Hand-poured soy wax' : 'Hand-glazed stoneware'}</p>
              <h1 className="font-display text-4xl sm:text-[3.2rem] mt-4 leading-[1.05]">{category.name}</h1>
              <p className="lede mt-5 max-w-xl">{category.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="badge border-beige bg-cream text-coffee">
                {isCandles ? <Flame className="w-3 h-3" /> : <Coffee className="w-3 h-3" />}
                {result.total} {result.total === 1 ? 'piece' : 'pieces'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-12 lg:py-16">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <aside className="lg:col-span-3">
            <form
              method="get"
              action={`/${categorySlug}`}
              className="overflow-hidden rounded-xl border border-beige/90 bg-cream shadow-soft lg:sticky lg:top-28"
            >
              <div className="flex items-center justify-between border-b border-beige/80 px-6 py-5">
                <h2 className="text-[10px] uppercase tracking-[0.24em] text-coffee">Refine</h2>
                {hasFilters ? (
                  <Link
                    href={`/${categorySlug}`}
                    className="text-[10px] uppercase tracking-[0.14em] text-warmgray/70 transition hover:text-coffee"
                  >
                    Clear all
                  </Link>
                ) : null}
              </div>

              <div className="space-y-7 p-6">
                <div>
                  <label className="label" htmlFor="f-q">
                    Search {isCandles ? 'scents' : 'designs'}
                  </label>
                  <div className="relative">
                    <input
                      id="f-q"
                      type="search"
                      name="q"
                      className="input !pl-10"
                      placeholder={isCandles ? 'e.g. Ocean Breeze' : 'e.g. Cat Lover'}
                      defaultValue={q}
                    />
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warmgray/50" />
                  </div>
                </div>

                <div className="border-t border-beige/70 pt-6">
                  <span className="label">Price range</span>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="number"
                      name="min_price"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      className="input !py-2.5 text-sm"
                      placeholder={String(Math.floor(bounds.min))}
                      defaultValue={minPrice > 0 ? Math.floor(minPrice) : ''}
                      aria-label="Minimum price"
                    />
                    <span className="text-[11px] uppercase tracking-[0.12em] text-warmgray/50">to</span>
                    <input
                      type="number"
                      name="max_price"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      className="input !py-2.5 text-sm"
                      placeholder={String(Math.ceil(bounds.max))}
                      defaultValue={maxPrice > 0 ? Math.floor(maxPrice) : ''}
                      aria-label="Maximum price"
                    />
                  </div>
                  <p className="hint">
                    {minPrice > 0 || maxPrice > 0
                      ? `Showing ${money(minPrice > 0 ? minPrice : bounds.min)} – ${money(maxPrice > 0 ? maxPrice : bounds.max)}`
                      : `Collection range ${money(bounds.min)} – ${money(bounds.max)}`}
                  </p>
                </div>

                <div className="border-t border-beige/70 pt-6">
                  <span className="label">Availability</span>
                  <div className="space-y-2.5">
                    {[
                      { value: '', label: 'All products' },
                      { value: 'in_stock', label: 'In stock' },
                      { value: 'out_of_stock', label: 'Out of stock' },
                    ].map((option) => (
                      <label key={option.value || 'all'} className="flex cursor-pointer items-center gap-2.5 text-sm">
                        <input
                          type="radio"
                          name="availability"
                          value={option.value}
                          className="checkbox !rounded-full"
                          defaultChecked={availability === option.value}
                        />
                        <span className={availability === option.value ? 'text-navy' : 'text-warmgray'}>
                          {option.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {options.length ? (
                  <div className="border-t border-beige/70 pt-6">
                    <span className="label">{groupLabel}</span>
                    <div className="space-y-2.5">
                      {options.map((option) => (
                        <label key={option.value} className="group flex cursor-pointer items-center gap-2.5 text-sm">
                          <input
                            type="checkbox"
                            name="group"
                            value={option.value}
                            className="checkbox"
                            defaultChecked={groups.includes(option.value)}
                          />
                          <span className={`flex-1 ${groups.includes(option.value) ? 'text-navy' : 'text-warmgray'}`}>
                            {option.value}
                          </span>
                          <span className="text-[10px] text-warmgray/45">{option.total}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}

                <input type="hidden" name="sort" value={sort} />

                <div className="space-y-2.5 border-t border-beige/70 pt-6">
                  <button type="submit" className="btn btn-primary btn-block btn-sm">
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Apply filters
                  </button>
                  {hasFilters ? (
                    <Link href={`/${categorySlug}`} className="btn btn-ghost btn-block btn-sm">
                      Reset
                    </Link>
                  ) : null}
                </div>
              </div>
            </form>
          </aside>

          <div className="lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-beige/70 pb-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-warmgray/70">
                Showing <span className="font-medium text-navy">{result.items.length}</span> of{' '}
                <span className="font-medium text-navy">{result.total}</span> {isCandles ? 'candles' : 'mugs'}
              </p>
              <form method="get" action={`/${categorySlug}`} className="flex items-center gap-2">
                {q ? <input type="hidden" name="q" value={q} /> : null}
                {minPrice ? <input type="hidden" name="min_price" value={minPrice} /> : null}
                {maxPrice ? <input type="hidden" name="max_price" value={maxPrice} /> : null}
                {availability ? <input type="hidden" name="availability" value={availability} /> : null}
                {groups.map((group) => (
                  <input key={group} type="hidden" name="group" value={group} />
                ))}
                <label htmlFor="sort" className="sr-only">Sort products</label>
                <select id="sort" name="sort" defaultValue={sort} className="select !w-auto !py-2.5 text-[11px]">
                  {Object.entries(SORT_OPTIONS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <button type="submit" className="btn btn-ghost btn-sm">Sort</button>
              </form>
            </div>

            {hasFilters ? (
              <div className="flex flex-wrap items-center gap-2 pt-5">
                <span className="text-[10px] uppercase tracking-[0.18em] text-warmgray/60">Active:</span>
                {q ? (
                  <Link href={without('q')} className="chip is-active">“{q}” <X className="w-3 h-3" /></Link>
                ) : null}
                {minPrice > 0 || maxPrice > 0 ? (
                  <Link href={without('min_price')} className="chip is-active">
                    {money(minPrice > 0 ? minPrice : bounds.min)} – {money(maxPrice > 0 ? maxPrice : bounds.max)}
                    <X className="w-3 h-3" />
                  </Link>
                ) : null}
                {availability ? (
                  <Link href={without('availability')} className="chip is-active">
                    {availability === 'in_stock' ? 'In stock' : 'Out of stock'} <X className="w-3 h-3" />
                  </Link>
                ) : null}
                {groups.map((group) => (
                  <Link key={group} href={without('group', group)} className="chip is-active">
                    {group} <X className="w-3 h-3" />
                  </Link>
                ))}
              </div>
            ) : null}

            {!result.items.length ? (
              <div className="mt-10 rounded-xl border border-beige/90 bg-cream p-12 text-center shadow-soft">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ivory text-coffee">
                  <Search className="w-7 h-7" />
                </span>
                <h2 className="font-display mt-6 text-2xl">No {isCandles ? 'candles' : 'mugs'} match those filters</h2>
                <p className="lede mx-auto mt-3 max-w-md">
                  Try widening the price range, choosing a different {groupLabel.toLowerCase()}, or clearing your search.
                </p>
                <Link href={`/${categorySlug}`} className="btn btn-primary mt-8">Clear filters</Link>
              </div>
            ) : (
              <>
                <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {result.items.map((product, index) => (
                    <ProductCard key={product.id} product={product} returnTo={returnTo} index={index} />
                  ))}
                </div>

                {result.pages > 1 ? (
                  <nav className="mt-14 flex flex-wrap items-center justify-center gap-2" aria-label="Pagination">
                    {page > 1 ? (
                      <Link
                        href={`/${categorySlug}${buildQuery({
                          q,
                          min_price: minPrice || undefined,
                          max_price: maxPrice || undefined,
                          availability,
                          group: groups.length ? groups : undefined,
                          sort: sort !== 'newest' ? sort : undefined,
                          page: page - 1,
                        })}`}
                        className="btn btn-ghost btn-sm"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    ) : null}
                    {Array.from({ length: result.pages }, (_, index) => index + 1).map((pageNumber) => {
                      const href = `/${categorySlug}${buildQuery({
                        q,
                        min_price: minPrice || undefined,
                        max_price: maxPrice || undefined,
                        availability,
                        group: groups.length ? groups : undefined,
                        sort: sort !== 'newest' ? sort : undefined,
                        page: pageNumber,
                      })}`;
                      return (
                        <Link
                          key={pageNumber}
                          href={href}
                          className={`btn btn-sm w-10 !px-0 ${pageNumber === result.page ? 'btn-primary' : 'btn-ghost'}`}
                          aria-current={pageNumber === result.page ? 'page' : undefined}
                        >
                          {pageNumber}
                        </Link>
                      );
                    })}
                    {page < result.pages ? (
                      <Link
                        href={`/${categorySlug}${buildQuery({
                          q,
                          min_price: minPrice || undefined,
                          max_price: maxPrice || undefined,
                          availability,
                          group: groups.length ? groups : undefined,
                          sort: sort !== 'newest' ? sort : undefined,
                          page: page + 1,
                        })}`}
                        className="btn btn-ghost btn-sm"
                        aria-label="Next page"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : null}
                  </nav>
                ) : null}
              </>
            )}
          </div>
        </div>
      </section>

      {(() => {
        const other = isCandles ? 'mugs' : 'candles';
        const otherImage = other === 'mugs' ? sectionImages.mugCategory : sectionImages.candleCategory;
        return (
          <section className="shell pb-20 lg:pb-28">
            <div className="overflow-hidden rounded-xl border border-beige/90 bg-cream shadow-soft">
              <div className="grid md:grid-cols-2 items-center">
                <div className="card-media aspect-[16/10] md:aspect-auto md:h-full md:min-h-[22rem]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={otherImage ? productImageUrl(otherImage.src) : `/images/${other === 'mugs' ? 'category-mugs.svg' : 'category-candles.svg'}`}
                    alt={otherImage ? otherImage.alt : other === 'mugs' ? 'Ceramic Mugs' : 'Scented Candles'}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="p-9 lg:p-12">
                  <p className="eyebrow eyebrow-line">Looking for the other aisle?</p>
                  <h2 className="font-display mt-4 text-2xl lg:text-3xl">
                    {other === 'mugs' ? 'Ceramic Mugs' : 'Scented Candles'}
                  </h2>
                  <p className="lede mt-3">
                    {other === 'mugs'
                      ? 'Cute and aesthetic ceramic mugs for slow, cosy mornings.'
                      : 'Hand-poured soy candles with coastal-inspired scent profiles.'}
                  </p>
                  <Link href={`/${other}`} className="btn btn-outline btn-sm mt-7">
                    Shop {other === 'mugs' ? 'ceramic mugs' : 'scented candles'} <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
      })()}
    </>
  );
}
