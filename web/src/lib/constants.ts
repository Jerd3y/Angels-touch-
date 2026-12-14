export const SITE_NAME = "Angel's Touch";
export const SITE_TAGLINE = 'Every Light Has a Purpose.';
export const CURRENCY_SYMBOL = '₱';

export const DELIVERY_FEE = 75;
export const FREE_DELIVERY_THRESHOLD = 1500;
export const DELIVERY_AREA = 'Metro Manila';
export const DELIVERY_ESTIMATE = '2–4 days';
export const LOW_STOCK_THRESHOLD = 5;
export const PRODUCTS_PER_PAGE = 9;

export const STORE_EMAIL = 'hello@angelstouch.test';
export const STORE_PHONE = '+63 900 000 0000';
export const STORE_ADDRESS = '12 Coastal Lane, BGC, Taguig City, Philippines';
export const STORE_HOURS = 'Mon–Sat, 9:00 AM – 7:00 PM';

export const UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
export const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export const ORDER_STATUSES = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
} as const;

export type OrderStatusKey = keyof typeof ORDER_STATUSES;

export const ORDER_STATUS_STEPS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const;

export const SORT_OPTIONS = {
  newest: 'Newest',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  name_asc: 'Name: A to Z',
} as const;

export const CATEGORY_CANDLES = 'candles';
export const CATEGORY_MUGS = 'mugs';
