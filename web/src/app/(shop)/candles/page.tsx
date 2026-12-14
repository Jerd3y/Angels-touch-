import { CatalogPage } from '@/components/CatalogPage';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Scented Candles',
  description: 'Hand-poured soy candles with coastal-inspired scent profiles.',
};

export default async function CandlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <CatalogPage categorySlug="candles" searchParams={await searchParams} />;
}
