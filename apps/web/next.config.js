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
      { source: '/images/:path*', headers: IMMUTABLE_CACHE_HEADER },
      { source: '/icons/:path*', headers: IMMUTABLE_CACHE_HEADER },
      { source: '/fonts/:path*', headers: IMMUTABLE_CACHE_HEADER },
    ];
  },
  async redirects() {
    return [
      { source: '/products', destination: '/shop', permanent: true },
      { source: '/products/:slug', destination: '/product/:slug', permanent: true },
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
    ];
  },
  async rewrites() {
    return [
      { source: '/uploads/:path*', destination: `${internalApiUrl}/uploads/:path*` },
      { source: '/:key([a-z0-9]{20,64}).txt', destination: '/api/indexnow?key=:key' },
    ];
  },
  images: {
    minimumCacheTTL: 2592000,
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75, 82],
    deviceSizes: [640, 1080, 1440],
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
