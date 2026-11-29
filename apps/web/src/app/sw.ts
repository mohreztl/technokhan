import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { ExpirationPlugin, NetworkFirst, Serwist } from 'serwist';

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
  networkTimeoutSeconds: 10,
  plugins: [
    new ExpirationPlugin({
      maxEntries: 32,
      maxAgeSeconds: 24 * 60 * 60,
      maxAgeFrom: 'last-used',
    }),
  ],
});

const navigationEntry = {
  matcher: ({ request }: { request: Request }) => request.mode === 'navigate',
  handler: {
    handle: async (options: Parameters<NetworkFirst['handle']>[0]) => {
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

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [navigationEntry, ...defaultCache],
});

serwist.addEventListeners();
