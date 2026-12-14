/* eslint-disable @next/next/no-img-element */
import { productImageUrl } from '@/lib/format';

export function ProductImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return <img src={src || productImageUrl(null)} alt={alt} loading="lazy" className={className} />;
}
