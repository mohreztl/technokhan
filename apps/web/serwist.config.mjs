import fs from 'node:fs';
import { serwist } from '@serwist/next/config';

/**
 * Extracts only the initial `<script src="/_next/static/chunks/...">` URLs
 * referenced by the offline shell (`/` and `/~offline`) so lazy-loaded dialogs,
 * `/admin/*` chunks, and demo fallbacks are runtime-cached on demand instead of
 * forcing multi-megabyte background downloads on every first-time mobile visit.
 */
function readOfflineShellChunkUrls() {
  const urls = new Set();
  for (const file of ['.next/server/app/index.html', '.next/server/app/~offline.html']) {
    try {
      const html = fs.readFileSync(file, 'utf8');
      for (const match of html.matchAll(/<script[^>]+src="\/_next\/(static\/chunks\/[^"]+\.js)"/g)) {
        urls.add(`.next/${match[1]}`);
      }
    } catch {
      // Ignore missing prerendered files in partial builds.
    }
  }
  return urls;
}

/**
 * Serwist in configurator mode: the service worker is built as its own step
 * after `next build`, not by a webpack plugin.
 *
 * Next 16 builds with Turbopack, and @serwist/next's plugin mode only knows
 * how to hook webpack — wrapping the Next config there makes the build refuse
 * to start. Here the worker is a separate command, so it works under either
 * bundler, and `next dev` never produces one (which is what you want: a stale
 * precache is the last thing you need while editing).
 */
export default serwist.withNextConfig(() => {
  const shellChunks = readOfflineShellChunkUrls();

  return {
    swSrc: 'src/app/sw.ts',
    swDest: 'public/sw.js',
    globDirectory: '.',
    precachePrerendered: false,
    globPatterns: [
      '.next/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,jfif,pjpeg,pjp,gif,svg,webp,json,webmanifest,ttf,woff,woff2}',
      '.next/server/app/{index,~offline}.html',
      'public/manifest.json',
      'public/icons/**/*',
      'public/images/{hero,hero-shelf}/**/*.webp',
      'public/images/{logo.svg,pattern.svg,placeholder.webp,placeholder-product.webp}',
    ],
    manifestTransforms: [
      async (entries) => ({
        manifest:
          shellChunks.size === 0
            ? entries
            : entries.filter(
                (entry) =>
                  !(
                    (entry.url.startsWith('.next/static/chunks/') || entry.url.startsWith('/_next/static/chunks/')) &&
                    entry.url.endsWith('.js') &&
                    !shellChunks.has(entry.url.replace(/^\/_next\//, '.next/'))
                  )
              ),
        warnings: [],
      }),
    ],
  };
});
