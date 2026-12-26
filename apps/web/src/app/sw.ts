import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from 'serwist';
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from 'serwist';

/**
 * The service worker. `next-pwa` used to generate this, but it was pinned to
 * webpack's workbox plugin and stopped being maintained at Next 12 — Next 16
 * builds with Turbopack, so it had no hook left to attach to.
 *
 * `__SW_MANIFEST` is replaced at build time with the precache list.
 */
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const navigationStrategy = new NetworkFirst({
  cacheName: 'pages',
  networkTimeoutSeconds: 6,
  plugins: [
    new ExpirationPlugin({
      maxEntries: 32,
      maxAgeSeconds: 24 * 60 * 60,
      maxAgeFrom: 'last-used',
    }),
  ],
});

const PRIVATE_ROUTE_PREFIXES = ['/admin', '/checkout', '/profile', '/orders', '/login', '/payment', '/api/'];

function isPrivatePath(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

const privateRoutesEntry: RuntimeCaching = {
  matcher: ({ url }) => isPrivatePath(url.pathname),
  handler: new NetworkOnly(),
};

const navigationEntry: RuntimeCaching = {
  matcher: ({ request, url }) => request.mode === 'navigate' && !isPrivatePath(url.pathname),
  handler: {
    handle: async (options) => {
      try {
        return await navigationStrategy.handle(options);
      } catch (error) {
        const fallback = await serwist.matchPrecache('/~offline');
        if (fallback) return fallback;
        throw error;
      }
    },
  },
};

const productImageEntry: RuntimeCaching = {
  matcher: ({ request, url }) =>
    request.method === 'GET' &&
    (url.pathname.startsWith('/images/migrated/') ||
      url.pathname.startsWith('/uploads/') ||
      url.pathname.startsWith('/_next/image')),
  handler: new CacheFirst({
    cacheName: 'product-images',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 160,
        maxAgeSeconds: 30 * 24 * 60 * 60,
        maxAgeFrom: 'last-used',
      }),
    ],
  }),
};

const catalogApiEntry: RuntimeCaching = {
  matcher: ({ request, url }) =>
    request.method === 'GET' &&
    (url.pathname.startsWith('/api/v1/products') ||
      url.pathname.startsWith('/api/v1/articles') ||
      url.pathname.startsWith('/api/v1/settings')),
  handler: new NetworkFirst({
    cacheName: 'catalog-api',
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({
        maxEntries: 64,
        maxAgeSeconds: 24 * 60 * 60,
        maxAgeFrom: 'last-used',
      }),
    ],
  }),
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [privateRoutesEntry, navigationEntry, productImageEntry, catalogApiEntry, ...defaultCache],
});

serwist.addEventListeners();
