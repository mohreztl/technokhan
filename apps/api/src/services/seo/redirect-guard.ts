import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

/** Top-level storefront paths that must NEVER be shadowed by a legacy root redirect. */
const RESERVED_ROOT_SEGMENTS = new Set([
  'about',
  'admin',
  'api',
  'blog',
  'brand',
  'brands',
  'cart',
  'categories',
  'category',
  'checkout',
  'compare',
  'contact',
  'design-system',
  'emalls.xml',
  'faq',
  'favicon.ico',
  'fonts',
  'icons',
  'images',
  'login',
  'manifest.json',
  'merchant-feed.xml',
  'og-image.png',
  'orders',
  'payment',
  'privacy',
  'product',
  'products',
  'profile',
  'robots.txt',
  'screenshots',
  'share',
  'shop',
  'sitemap.xml',
  'sitemap_index.xml',
  'sw.js',
  'terms',
  'torob.xml',
  'track',
  'uploads',
  'wishlist',
  '~offline',
]);

interface CachedRedirect {
  id?: string;
  targetPath: string;
  statusCode: number;
}

const REDIRECT_CACHE_TTL_MS = 60_000;
let redirectMapCache: { expiresAt: number; map: Map<string, CachedRedirect> } | null = null;

export function invalidateRedirectCache(): void {
  redirectMapCache = null;
}

export function normalizeRedirectPath(rawPath: string): string {
  let clean = rawPath.trim();
  try {
    if (/^https?:\/\//i.test(clean)) {
      const parsed = new URL(clean);
      clean = parsed.pathname;
    }
  } catch {
    // plain path
  }
  const qIndex = clean.indexOf('?');
  if (qIndex >= 0) clean = clean.slice(0, qIndex);
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // malformed encoding kept as-is
  }
  if (!clean.startsWith('/')) clean = `/${clean}`;
  if (clean.length > 1) clean = clean.replace(/\/+$/, '');
  return clean.toLowerCase();
}

export function isReservedRootPath(normalizedPath: string): boolean {
  const firstSegment = normalizedPath.split('/').filter(Boolean)[0]?.toLowerCase();
  if (!firstSegment) return true;
  if (RESERVED_ROOT_SEGMENTS.has(firstSegment)) return true;
  if (firstSegment.startsWith('_next') || firstSegment.endsWith('.txt') || firstSegment.endsWith('.xml')) {
    return true;
  }
  return false;
}

/**
 * Records a 301 redirect and flattens any existing chains (`A → oldPath` becomes `A → newPath`).
 */
export async function upsertSeoRedirect(input: {
  sourcePath: string;
  targetPath: string;
  statusCode?: number;
  reason?: string;
}): Promise<boolean> {
  const sourcePath = normalizeRedirectPath(input.sourcePath);
  const targetPath = /^https?:\/\//i.test(input.targetPath.trim())
    ? input.targetPath.trim()
    : normalizeRedirectPath(input.targetPath);

  if (sourcePath === '/' || sourcePath === targetPath) return false;

  // Avoid redirect loops: if targetPath currently redirects to sourcePath, delete the reverse rule
  await prisma.seoRedirect.deleteMany({
    where: { sourcePath: targetPath, targetPath: sourcePath },
  });

  await prisma.seoRedirect.upsert({
    where: { sourcePath },
    create: {
      sourcePath,
      targetPath,
      statusCode: input.statusCode ?? 301,
      reason: input.reason ?? 'manual',
      isActive: true,
    },
    update: {
      targetPath,
      statusCode: input.statusCode ?? 301,
      reason: input.reason ?? 'manual',
      isActive: true,
    },
  });

  // Flatten chains: anything previously pointing to `sourcePath` now points straight to `targetPath`
  await prisma.seoRedirect.updateMany({
    where: { targetPath: sourcePath, sourcePath: { not: targetPath } },
    data: { targetPath },
  });

  invalidateRedirectCache();
  return true;
}

/** Automatically creates a 301 redirect whenever a product or article slug changes. */
export async function recordSlugChangeRedirect(
  kind: 'product' | 'article',
  oldSlug: string | null | undefined,
  newSlug: string | null | undefined
): Promise<void> {
  if (!oldSlug || !newSlug || oldSlug === newSlug) return;
  const prefix = kind === 'product' ? '/product' : '/blog';
  try {
    await upsertSeoRedirect({
      sourcePath: `${prefix}/${oldSlug}`,
      targetPath: `${prefix}/${newSlug}`,
      statusCode: 301,
      reason: 'slug_change',
    });
  } catch (err) {
    logger.warn({ err, kind, oldSlug, newSlug }, 'Failed to record slug-change 301 redirect');
  }
}

/**
 * Ensures every active magazine article has a root-level WordPress legacy 301 rule
 * (`/<post-slug>` → `/blog/<post-slug>`), recovering traffic & Search Console 404s
 * from the old WordPress permalink structure (`/%postname%/`).
 */
export async function syncWordPressLegacyRedirects(): Promise<{ scanned: number; createdOrUpdated: number }> {
  const articles = await prisma.article.findMany({
    where: { isActive: true },
    select: { slug: true },
  });

  let createdOrUpdated = 0;
  for (const article of articles) {
    const sourcePath = normalizeRedirectPath(`/${article.slug}`);
    if (isReservedRootPath(sourcePath)) continue;
    const targetPath = `/blog/${article.slug}`;

    const existing = await prisma.seoRedirect.findUnique({ where: { sourcePath } });
    if (existing && existing.targetPath === targetPath && existing.isActive) continue;

    const ok = await upsertSeoRedirect({
      sourcePath,
      targetPath,
      statusCode: 301,
      reason: 'wordpress_migration',
    });
    if (ok) createdOrUpdated++;
  }

  invalidateRedirectCache();
  return { scanned: articles.length, createdOrUpdated };
}

async function getActiveRedirectMap(): Promise<Map<string, CachedRedirect>> {
  const now = Date.now();
  if (redirectMapCache && redirectMapCache.expiresAt > now) {
    return redirectMapCache.map;
  }

  const map = new Map<string, CachedRedirect>();
  const [redirects, articles] = await Promise.all([
    prisma.seoRedirect.findMany({
      where: { isActive: true },
      select: { id: true, sourcePath: true, targetPath: true, statusCode: true },
    }),
    prisma.article.findMany({
      where: { isActive: true },
      select: { slug: true },
    }),
  ]);

  // Seed root article fallbacks first so explicit SeoRedirect rows can override if needed
  for (const article of articles) {
    const rootPath = normalizeRedirectPath(`/${article.slug}`);
    if (!isReservedRootPath(rootPath)) {
      map.set(rootPath, { targetPath: `/blog/${article.slug}`, statusCode: 301 });
    }
  }

  for (const row of redirects) {
    map.set(normalizeRedirectPath(row.sourcePath), {
      id: row.id,
      targetPath: row.targetPath,
      statusCode: row.statusCode,
    });
  }

  redirectMapCache = { expiresAt: now + REDIRECT_CACHE_TTL_MS, map };
  return map;
}

/** Fast (<2ms cached) lookup for legacy/custom redirects; increments hit counter asynchronously. */
export async function resolveRedirectPath(
  rawPath: string
): Promise<{ targetPath: string; statusCode: number } | null> {
  const normalized = normalizeRedirectPath(rawPath);
  if (normalized === '/') return null;

  try {
    const map = await getActiveRedirectMap();
    const hit = map.get(normalized);
    if (hit) {
      if (hit.id) {
        void prisma.seoRedirect
          .update({
            where: { id: hit.id },
            data: { hitCount: { increment: 1 }, lastHitAt: new Date() },
          })
          .catch(() => undefined);
      }
      return { targetPath: hit.targetPath, statusCode: hit.statusCode };
    }

    // Single-segment root fallback: check if a WooCommerce product slug was linked at root `/<product-slug>`
    const segments = normalized.split('/').filter(Boolean);
    if (segments.length === 1 && !isReservedRootPath(normalized)) {
      const candidateSlug = segments[0]!;
      const product = await prisma.product.findFirst({
        where: { isActive: true, slug: candidateSlug },
        select: { slug: true },
      });
      if (product?.slug) {
        return { targetPath: `/product/${product.slug}`, statusCode: 301 };
      }
    }
  } catch (err) {
    logger.warn({ err, rawPath }, 'Redirect resolution lookup failed');
  }

  return null;
}
