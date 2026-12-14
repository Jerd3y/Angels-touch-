import { ProductDetailPage } from '@/components/ProductDetailPage';

export default async function CandleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  return <ProductDetailPage categorySlug="candles" slug={slug} searchParams={await searchParams} />;
}
