import { ProductDetailPage } from '@/components/ProductDetailPage';

export default async function MugDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  return <ProductDetailPage categorySlug="mugs" slug={slug} searchParams={await searchParams} />;
}
