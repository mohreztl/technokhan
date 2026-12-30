const path = require('path');

const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
let apiHost = null;
try {
  apiHost = new URL(apiUrl);
} catch {
  apiHost = null;
}

// Uploaded images are served by the API; the storefront proxies /uploads to it.
const internalApiUrl = (process.env.INTERNAL_API_URL || 'http://localhost:5000').replace(/\/$/, '');

// The standalone bundle is traced with symlinks, which Windows refuses unless Developer
// Mode is enabled. Docker and CI (Linux) always produce it; set NEXT_STANDALONE to override.
const standalone =
  process.env.NEXT_STANDALONE === 'true' ||
  (process.env.NEXT_STANDALONE !== 'false' && process.platform !== 'win32');

const IMMUTABLE_CACHE_HEADER = [
  { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
];

const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://technokhan.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://gateway.zibal.ir https://payment.zarinpal.com",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP_DIRECTIVES },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@technokhan/shared'],
  ...(standalone ? { output: 'standalone' } : {}),
  devIndicators: false,
  outputFileTracingRoot: path.join(__dirname, '../../'),
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'date-fns',
      'date-fns-jalali',
      'framer-motion',
      '@technokhan/shared',
    ],
  },
  async headers() {
    return [
      { source: '/:path*', headers: SECURITY_HEADERS },
      {
        source: '/sw.js',
        headers: [
          ...SECURITY_HEADERS,
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
      { source: '/images/:path*', headers: IMMUTABLE_CACHE_HEADER },
      { source: '/icons/:path*', headers: IMMUTABLE_CACHE_HEADER },
      { source: '/fonts/:path*', headers: IMMUTABLE_CACHE_HEADER },
    ];
  },
  async redirects() {
    return [
      { source: '/products', destination: '/shop', permanent: true },
      { source: '/products/:slug', destination: '/product/:slug', permanent: true },
      // Legacy storefront & WordPress routes still receiving GSC impressions/clicks
      { source: '/contact-us', destination: '/contact', permanent: true },
      { source: '/about-us', destination: '/about', permanent: true },
      { source: '/my-account', destination: '/profile', permanent: true },
      { source: '/category/cable-and-charger', destination: '/category/cables-chargers', permanent: true },
      { source: '/category/cigarette-lighter-charger', destination: '/category/car-chargers', permanent: true },
      { source: '/category/headphones-and-hands-free', destination: '/category/headphones', permanent: true },
      { source: '/category/holder', destination: '/category/holders', permanent: true },
      { source: '/category/power-bank', destination: '/category/powerbank', permanent: true },
      { source: '/category/computer-products', destination: '/category/computer-accessories', permanent: true },
      { source: '/product-category/computer-products', destination: '/category/computer-accessories', permanent: true },
      { source: '/product-category/cable-and-charger', destination: '/category/cables-chargers', permanent: true },
      { source: '/product-category/cigarette-lighter-charger', destination: '/category/car-chargers', permanent: true },
      { source: '/product-category/headphones-and-hands-free', destination: '/category/headphones', permanent: true },
      { source: '/product-category/holder', destination: '/category/holders', permanent: true },
      { source: '/product-category/power-bank', destination: '/category/powerbank', permanent: true },
      { source: '/%D8%A8%D8%B1%D9%86%D8%AF/ultarsur', destination: '/brand/ultrasur', permanent: true },
      { source: '/%D8%A8%D8%B1%D9%86%D8%AF/:slug', destination: '/brand/:slug', permanent: true },
      // WordPress / WooCommerce legacy taxonomy & feed 301s
      { source: '/product-category/:slug', destination: '/category/:slug', permanent: true },
      { source: '/product-category/:parent/:slug', destination: '/category/:slug', permanent: true },
      { source: '/product-tag/:slug*', destination: '/shop', permanent: true },
      { source: '/tag/:slug*', destination: '/blog', permanent: true },
      { source: '/author/:slug*', destination: '/blog', permanent: true },
      { source: '/feed', destination: '/blog/rss.xml', permanent: true },
      { source: '/feed/:path*', destination: '/blog/rss.xml', permanent: true },
      { source: '/comments/feed', destination: '/blog/rss.xml', permanent: true },
      { source: '/wp-sitemap.xml', destination: '/sitemap.xml', permanent: true },
      // Legacy migrated WordPress pages under /blog/* -> canonical Next.js routes
      { source: '/blog/home', destination: '/', permanent: true },
      { source: '/blog/shop', destination: '/shop', permanent: true },
      { source: '/blog/cart', destination: '/cart', permanent: true },
      { source: '/blog/checkout', destination: '/checkout', permanent: true },
      { source: '/blog/my-account', destination: '/profile', permanent: true },
      { source: '/blog/contact-us', destination: '/contact', permanent: true },
      { source: '/blog/about-us', destination: '/about', permanent: true },
      { source: '/blog/wishlist', destination: '/wishlist', permanent: true },
      { source: '/blog/blog', destination: '/blog', permanent: true },
      { source: '/blog/compare-products', destination: '/compare', permanent: true },
      { source: '/blog/sample-page', destination: '/blog', permanent: true },
      { source: '/blog/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/blog/refund_returns', destination: '/terms', permanent: true },
      { source: '/blog/e1', destination: '/category/phone-cases', permanent: true },
      { source: '/blog/e3', destination: '/category/headphones', permanent: true },
      // Normalized legacy product slugs (percent-encoded & underscore -> clean hyphenated Latin slugs)
      { source: '/product/soreme-ultra-u_c2p-100w-usb-c-cable-1-2m', destination: '/product/soreme-ultra-u-c2p-100w-usb-c-cable-1-2m', permanent: true },
      { source: '/product/ultrasor-type-c-double-ended-tpe-cable-model-u_c11p', destination: '/product/ultrasor-type-c-double-ended-tpe-cable-model-u-c11p', permanent: true },
      { source: '/product/ldnio-wireless-charger-holder-model-mw21_1-2', destination: '/product/ldnio-wireless-charger-holder-model-mw21-1-2', permanent: true },
      { source: '/product/hemp-cable-27w-1-2m-type-c-to-iphone-c-i-ultra-sur-ultra-sur-model-u_c2l', destination: '/product/hemp-cable-27w-1-2m-type-c-to-iphone-ultra-sur-u-c2l', permanent: true },
      { source: '/product/%D8%B3%D8%A7%D8%B9%D8%AA-%D9%87%D9%88%D8%B4%D9%85%D9%86%D8%AF-proone-%D9%85%D8%AF%D9%84-pws08', destination: '/product/proone-pws08-smartwatch', permanent: true },
      { source: '/product/%D8%B3%D8%A7%D8%B9%D8%AA-%D9%87%D9%88%D8%B4%D9%85%D9%86%D8%AF-proone-%D9%85%D8%AF%D9%84-pws12', destination: '/product/proone-pws12-smartwatch', permanent: true },
      { source: '/product/%D8%A7%D8%B3%D9%BE%DB%8C%DA%A9%D8%B1-sound-bar-%D8%A8%D8%B1%D9%86%D8%AF-kimiso-%D9%85%D8%AF%D9%84-kms-140', destination: '/product/kimiso-kms-140-soundbar-speaker', permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: '/uploads/:path*', destination: `${internalApiUrl}/uploads/:path*` },
      { source: '/:key([a-zA-Z0-9-]{20,64}).txt', destination: '/api/indexnow?key=:key' },
    ];
  },
  images: {
    minimumCacheTTL: 2592000,
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75, 82],
    deviceSizes: [640, 750, 828, 1080, 1440],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: apiHost
      ? [
          {
            protocol: apiHost.protocol.replace(':', ''),
            hostname: apiHost.hostname,
            port: apiHost.port,
            pathname: '/**',
          },
        ]
      : [],
  },
};

module.exports = nextConfig;
