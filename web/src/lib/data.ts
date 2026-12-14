import { unstable_cache } from 'next/cache';
import { prisma } from './prisma';
import { PRODUCTS_PER_PAGE } from './constants';
import { Prisma } from '@prisma/client';

export type CatalogFilters = {
  q?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: '' | 'in_stock' | 'out_of_stock';
  groups?: string[];
  groupColumn?: 'scent_family' | 'design';
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
  page?: number;
  perPage?: number;
};

export const productCardInclude = Prisma.validator<Prisma.ProductInclude>()({
  category: true,
  variants: { orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] },
});

export type ProductCardData = Prisma.ProductGetPayload<{ include: typeof productCardInclude }>;

export function availableStockOf(product: { stock: number; variants: { stock: number }[] }): number {
  if (product.variants.length) return Math.max(0, product.variants.reduce((sum, v) => sum + v.stock, 0));
  return Math.max(0, product.stock);
}

export async function catalogProducts(filters: CatalogFilters) {
  const q = (filters.q ?? '').trim();
  const categorySlug = filters.categorySlug ?? '';
  const groupColumn = filters.groupColumn ?? 'design';
  const groups = (filters.groups ?? []).filter(Boolean);
  const minPrice = filters.minPrice && filters.minPrice > 0 ? filters.minPrice : null;
  const maxPrice = filters.maxPrice && filters.maxPrice > 0 ? filters.maxPrice : null;

  const where: Prisma.ProductWhereInput = {
    status: 'active',
    ...(categorySlug && categorySlug !== 'all' ? { category: { slug: categorySlug } } : {}),
    ...(minPrice !== null ? { price: { gte: minPrice } } : {}),
    ...(maxPrice !== null ? { price: { ...(minPrice !== null ? { gte: minPrice } : {}), lte: maxPrice } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { shortDescription: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(groups.length
      ? groupColumn === 'scent_family'
        ? { scentFamily: { in: groups } }
        : { design: { in: groups } }
      : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] = (() => {
    switch (filters.sort) {
      case 'price_asc':
        return [{ price: 'asc' }, { name: 'asc' }];
      case 'price_desc':
        return [{ price: 'desc' }, { name: 'asc' }];
      case 'name_asc':
        return [{ name: 'asc' }];
      default:
        return [{ createdAt: 'desc' }, { id: 'desc' }];
    }
  })();

  const perPage = filters.perPage ?? PRODUCTS_PER_PAGE;
  const availability = filters.availability ?? '';

  // The availability filter depends on variant stock, which lives in a child
  // table. Only then do we load every row and filter in memory. Every other
  // catalog view is paginated by the database.
  if (!availability) {
    const requestedPage = Math.max(1, Math.floor(filters.page ?? 1));
    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (requestedPage - 1) * perPage,
        take: perPage,
        include: productCardInclude,
        relationLoadStrategy: 'join',
      }),
    ]);
    const pages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(requestedPage, pages);
    const items =
      page === requestedPage
        ? rows
        : await prisma.product.findMany({
            where,
            orderBy,
            skip: (page - 1) * perPage,
            take: perPage,
            include: productCardInclude,
            relationLoadStrategy: 'join',
          });
    return { items, total, page, pages, perPage };
  }

  const rows = await prisma.product.findMany({
    where,
    orderBy,
    include: productCardInclude,
    relationLoadStrategy: 'join',
  });

  const filtered = rows.filter((product) => {
    const stock = availableStockOf(product);
    if (availability === 'in_stock') return stock > 0;
    if (availability === 'out_of_stock') return stock <= 0;
    return true;
  });

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.max(1, Math.min(filters.page ?? 1, pages));
  const items = filtered.slice((page - 1) * perPage, page * perPage);

  return { items, total, page, pages, perPage };
}

export type CatalogFacets = {
  min: number;
  max: number;
  groups: { value: string; total: number }[];
};

/**
 * Category and filter metadata change only when an admin edits a product, so
 * they are cached and invalidated with the `catalog` tag. This removes two or
 * three remote database round trips from every catalog view.
 */
export const getCategoryCached = unstable_cache(
  async (slug: string) => prisma.category.findUnique({ where: { slug } }),
  ['category-by-slug'],
  { revalidate: 600, tags: ['catalog'] },
);

export const catalogFacets = unstable_cache(
  async (categoryId: number, column: 'scent_family' | 'design'): Promise<CatalogFacets> => {
    const rows = await prisma.product.findMany({
      where: { categoryId, status: 'active' },
      select: { price: true, scentFamily: true, design: true },
    });

    let min = Number.POSITIVE_INFINITY;
    let max = 0;
    const counts = new Map<string, number>();

    for (const row of rows) {
      const price = Number(row.price);
      if (price < min) min = price;
      if (price > max) max = price;
      const value = column === 'scent_family' ? row.scentFamily : row.design;
      if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    return {
      min: Number.isFinite(min) ? min : 0,
      max: max || 1000,
      groups: [...counts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([value, total]) => ({ value, total })),
    };
  },
  ['catalog-facets'],
  { revalidate: 300, tags: ['catalog'] },
);

export async function priceBounds(categoryId: number) {
  const result = await prisma.product.aggregate({
    where: { categoryId, status: 'active' },
    _min: { price: true },
    _max: { price: true },
  });
  return {
    min: Number(result._min.price ?? 0),
    max: Number(result._max.price ?? 1000),
  };
}

export async function filterOptions(categoryId: number, column: 'scent_family' | 'design') {
  const field = column === 'scent_family' ? 'scentFamily' : 'design';
  const rows = await prisma.product.findMany({
    where: { categoryId, status: 'active', [field]: { not: null } },
    select: { scentFamily: true, design: true },
  });

  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = field === 'scentFamily' ? row.scentFamily : row.design;
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([value, total]) => ({ value, total }));
}

export async function getCategory(slug: string) {
  return prisma.category.findUnique({ where: { slug } });
}

export async function allCategories() {
  return prisma.category.findMany({ orderBy: { id: 'asc' } });
}

const productDetailInclude = Prisma.validator<Prisma.ProductInclude>()({
  category: true,
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
  variants: { orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] },
  candleDetails: true,
  mugDetails: true,
});

export type ProductDetail = Prisma.ProductGetPayload<{ include: typeof productDetailInclude }>;

export async function getProductBySlug(slug: string, activeOnly = true): Promise<ProductDetail | null> {
  return prisma.product.findFirst({
    where: { slug, ...(activeOnly ? { status: 'active' } : {}) },
    include: productDetailInclude,
    relationLoadStrategy: 'join',
  });
}

export async function getProductById(id: number): Promise<ProductDetail | null> {
  return prisma.product.findUnique({ where: { id }, include: productDetailInclude, relationLoadStrategy: 'join' });
}

export async function getProductForCart(productId: number, variantId: number | null) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      category: true,
      variants: { orderBy: [{ isDefault: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }] },
    },
  });
  if (!product) return { product: null, variant: null };
  const variant = variantId ? product.variants.find((v) => v.id === variantId) ?? null : null;
  return { product, variant };
}

export async function getFeaturedProducts(limit = 8) {
  return prisma.product.findMany({
    where: { status: 'active', isFeatured: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: limit,
    include: productCardInclude,
    relationLoadStrategy: 'join',
  });
}

export async function getFeaturedMugs(limit = 4) {
  return prisma.product.findMany({
    where: { status: 'active', isFeatured: true, category: { slug: 'mugs' } },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: limit,
    include: productCardInclude,
    relationLoadStrategy: 'join',
  });
}

export async function getFeaturedCandles(limit = 4) {
  return prisma.product.findMany({
    where: { status: 'active', isFeatured: true, category: { slug: 'candles' } },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: limit,
    include: productCardInclude,
    relationLoadStrategy: 'join',
  });
}

export type ReviewStat = { average: number; count: number };

/** One grouped query for the review badge on each card, never one per card. */
export async function reviewStatsFor(productIds: number[]): Promise<Record<number, ReviewStat>> {
  if (!productIds.length) return {};
  const rows = await prisma.review.groupBy({
    by: ['productId'],
    where: { productId: { in: productIds }, isApproved: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const stats: Record<number, ReviewStat> = {};
  for (const row of rows) {
    stats[row.productId] = {
      average: Math.round((row._avg.rating ?? 0) * 10) / 10,
      count: row._count._all,
    };
  }
  return stats;
}

export async function getProductCounts() {
  const rows = await prisma.product.groupBy({
    by: ['categoryId'],
    where: { status: 'active' },
    _count: { _all: true },
  });
  const counts: Record<number, number> = {};
  for (const row of rows) counts[row.categoryId] = row._count._all;
  return counts;
}

export async function getApprovedReviews(limit = 3, productId?: number) {
  return prisma.review.findMany({
    where: { isApproved: true, ...(productId ? { productId } : {}) },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      user: { select: { fullName: true } },
      product: { select: { name: true, slug: true, category: { select: { slug: true } } } },
    },
  });
}

export async function getProductRating(productId: number) {
  const result = await prisma.review.aggregate({
    where: { productId, isApproved: true },
    _count: { _all: true },
    _avg: { rating: true },
  });
  return {
    count: result._count._all,
    average: Math.round((result._avg.rating ?? 0) * 10) / 10,
  };
}

export type SectionImage = { src: string; alt: string; name: string } | null;

/**
 * Front-page pictures come from the Admin Dashboard. Each section uses a
 * real uploaded product photo: the newest featured candle or mug for a
 * lifestyle frame, and the section leader (best seller first) for a
 * collection card. Nothing is hardcoded, so an admin upload or main-image
 * change shows here on the next refresh. Returns null
 * when a category has no photo yet; callers keep their placeholder then.
 */
export async function getSectionImages() {
  const photo = (value: string | null | undefined) => {
    if (!value) return false;
    const v = value.trim();
    return v.startsWith('/uploads/') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(v);
  };

  const load = (slug: string) =>
    prisma.product.findMany({
      where: { status: 'active', category: { slug }, image: { not: null } },
      orderBy: [{ isBestSeller: 'desc' }, { isFeatured: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      select: { name: true, image: true },
      take: 12,
    });

  const [candleRows, mugRows] = await Promise.all([load('candles'), load('mugs')]);
  const firstPhoto = (rows: { name: string; image: string | null }[]): SectionImage => {
    const row = rows.find((item) => photo(item.image));
    return row && row.image ? { src: row.image, alt: row.name, name: row.name } : null;
  };

  return {
    hero: firstPhoto(candleRows),
    candleCategory: firstPhoto(candleRows),
    mugCategory: firstPhoto(mugRows),
    aboutCandle: firstPhoto(candleRows),
    aboutMug: firstPhoto(mugRows),
  };
}

export async function getApprovedReviewsForProduct(productId: number) {
  return prisma.review.findMany({
    where: { productId, isApproved: true },
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { fullName: true } } },
  });
}

export async function getUserReviewForProduct(userId: number, productId: number) {
  return prisma.review.findUnique({
    where: { userId_productId: { userId, productId } },
  });
}
