import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

// Keep inline styles for Tailwind + Google Fonts, but block third-party
// scripts, framing and plugin content. Next injects inline bootstrap scripts,
// so 'unsafe-inline' is required until the app moves to nonce-based CSP.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https:",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isDev
    ? []
    : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Product image uploads are capped at 2 MB each; allow a main image plus six gallery shots.
      bodySizeLimit: '16mb',
    },
  },
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  async redirects() {
    // Keep old PHP URLs working for bookmarks and any external links.
    return [
      { source: '/index.php', destination: '/', permanent: true },
      { source: '/candles.php', destination: '/candles', permanent: true },
      { source: '/mugs.php', destination: '/mugs', permanent: true },
      { source: '/candle-details.php', destination: '/candles', permanent: true },
      { source: '/mug-details.php', destination: '/mugs', permanent: true },
      { source: '/search.php', destination: '/search', permanent: true },
      { source: '/cart.php', destination: '/cart', permanent: true },
      { source: '/checkout.php', destination: '/checkout', permanent: true },
      { source: '/order-confirmation.php', destination: '/order-confirmation', permanent: true },
      { source: '/login.php', destination: '/login', permanent: true },
      { source: '/register.php', destination: '/register', permanent: true },
      { source: '/logout.php', destination: '/logout', permanent: false },
      { source: '/about.php', destination: '/about', permanent: true },
      { source: '/contact.php', destination: '/contact', permanent: true },
      { source: '/account/profile.php', destination: '/account/profile', permanent: false },
      { source: '/account/orders.php', destination: '/account/orders', permanent: false },
      { source: '/account/order-details.php', destination: '/account/orders', permanent: false },
      { source: '/admin/index.php', destination: '/admin', permanent: false },
      { source: '/admin/customers.php', destination: '/admin/customers', permanent: false },
      { source: '/admin/inventory.php', destination: '/admin/inventory', permanent: false },
      { source: '/admin/messages.php', destination: '/admin/messages', permanent: false },
      { source: '/admin/orders.php', destination: '/admin/orders', permanent: false },
      { source: '/admin/order-details.php', destination: '/admin/orders', permanent: false },
      { source: '/admin/products.php', destination: '/admin/products', permanent: false },
      { source: '/admin/product-form.php', destination: '/admin/products/new', permanent: false },
      { source: '/admin/reviews.php', destination: '/admin/reviews', permanent: false },
      { source: '/admin/login.php', destination: '/login?next=/admin', permanent: false },
      { source: '/admin/logout.php', destination: '/logout', permanent: false },
    ];
  },
};

export default nextConfig;
