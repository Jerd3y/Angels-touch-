import { CatalogPage } from '@/components/CatalogPage';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ceramic Mugs',
  description: 'Cute and aesthetic ceramic mugs for slow, cosy mornings.',
};

export default async function MugsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <CatalogPage categorySlug="mugs" searchParams={await searchParams} />;
}
