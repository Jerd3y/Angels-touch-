import { CURRENCY_SYMBOL, LOW_STOCK_THRESHOLD } from './constants';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from './payments';

export function money(amount: number | string | { toString(): string }): string {
  const value = typeof amount === 'number' ? amount : Number(amount.toString());
  return CURRENCY_SYMBOL + value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatDate(value: Date | string | null | undefined, withTime = false): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  });
}

export function timeAgo(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) {
    const hours = Math.floor(diff / 3600);
    return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  }
  if (diff < 604800) {
    const days = Math.floor(diff / 86400);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  }
  return formatDate(date);
}

export function slugify(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'product';
}

export function excerpt(text: string | null | undefined, length = 90): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= length) return clean;
  return clean.slice(0, length - 1) + '…';
}

/** Product images may be a seed filename, an absolute blob URL, or a local upload. */
export function productImageUrl(image: string | null | undefined): string {
  const value = (image ?? '').trim();
  if (!value) return '/images/placeholder.svg';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return value;
  return `/images/products/${encodeURIComponent(value)}`;
}

export function categoryImageUrl(image: string | null | undefined): string {
  const value = (image ?? '').trim();
  if (!value) return '/images/placeholder.svg';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return value;
  return `/images/${encodeURIComponent(value)}`;
}

export function imageNameFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const clean = url.split('?')[0];
  const name = clean.split('/').pop();
  return name || null;
}

export function orderStatusBadge(status: string): string {
  switch (status) {
    case 'pending':
      return 'bg-beige/60 text-coffee border-beige';
    case 'confirmed':
      return 'bg-sage-soft text-moss border-sage/30';
    case 'processing':
      return 'bg-navy/10 text-navy border-navy/20';
    case 'shipped':
      return 'bg-coffee/10 text-coffee border-coffee/25';
    case 'delivered':
      return 'bg-sage/20 text-moss border-sage/40';
    case 'cancelled':
      return 'bg-blush/50 text-coffee border-blush';
    default:
      return 'bg-beige/50 text-navy border-beige';
  }
}

export function paymentLabel(method: string): string {
  return PAYMENT_METHOD_LABELS[method as keyof typeof PAYMENT_METHOD_LABELS] ?? method.toUpperCase();
}

export function paymentStatusLabel(status: string): string {
  return PAYMENT_STATUS_LABELS[status as keyof typeof PAYMENT_STATUS_LABELS] ?? status;
}

export function paymentStatusBadge(status: string): string {
  switch (status) {
    case 'paid':
      return 'bg-sage-soft text-moss border-sage/40';
    case 'awaiting_verification':
      return 'bg-beige/70 text-coffee border-beige';
    case 'awaiting_payment':
      return 'bg-blush/40 text-coffee border-blush';
    case 'refunded':
      return 'bg-navy/10 text-navy border-navy/20';
    case 'failed':
      return 'bg-[#f7e7e4] text-[#a24b41] border-[#e7c9c4]';
    default:
      return 'bg-ivory text-warmgray border-beige';
  }
}

/** Badge copy and tone for a stock quantity, matching the storefront. */
export function stockLabel(quantity: number): { text: string; className: string } {
  if (quantity <= 0) return { text: 'Out of stock', className: 'bg-blush/40 text-coffee border-blush' };
  if (quantity <= LOW_STOCK_THRESHOLD) {
    return { text: `Only ${quantity} left`, className: 'bg-beige/60 text-coffee border-beige' };
  }
  return { text: 'In stock', className: 'bg-white/70 text-navy border-beige/70' };
}
