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
const HIT_FLUSH_INTERVAL_MS = 60_000;

let redirectMapCache: { expiresAt: number; map: Map<string, CachedRedirect> } | null = null;
let redirectMapInFlight: Promise<Map<string, CachedRedirect>> | null = null;
const pendingHitCounts = new Map<string, number>();
let flushTimer: ReturnType<typeof setInterval> | null = null;

/** Periodically flushes batched redirect hit counts to Postgres instead of writing on every request. */
export async function flushRedirectHitCounts(): Promise<void> {
  if (pendingHitCounts.size === 0) return;
  const snapshot = Array.from(pendingHitCounts.entries());
  pendingHitCounts.clear();
  const now = new Date();
  for (const [id, count] of snapshot) {
    try {
      await prisma.seoRedirect.updateMany({
        where: { id },
        data: { hitCount: { increment: count }, lastHitAt: now },
      });
    } catch {
      // ignore deleted/transient errors
    }
  }
}

function ensureHitFlusher(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    void flushRedirectHitCounts();
  }, HIT_FLUSH_INTERVAL_MS);
  flushTimer.unref?.();
}

export function stopRedirectHitFlusher(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

export function invalidateRedirectCache(): void {
  redirectMapCache = null;
  redirectMapInFlight = null;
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
 * (`/<post-slug>` → `/blog/<post-slug>`), preloading existing rules in one query (no N+1).
 */
export async function syncWordPressLegacyRedirects(): Promise<{ scanned: number; createdOrUpdated: number }> {
  const [articles, existingRules] = await Promise.all([
    prisma.article.findMany({ where: { isActive: true }, select: { slug: true } }),
    prisma.seoRedirect.findMany({
      select: { sourcePath: true, targetPath: true, isActive: true },
      take: 10_000,
    }),
  ]);

  const existingBySource = new Map(existingRules.map((r) => [r.sourcePath, r]));
  let createdOrUpdated = 0;

  for (const article of articles) {
    const sourcePath = normalizeRedirectPath(`/${article.slug}`);
    if (isReservedRootPath(sourcePath)) continue;
    const targetPath = `/blog/${article.slug}`;

    const existing = existingBySource.get(sourcePath);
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

/**
 * Coalesced in-memory map covering explicit SeoRedirect rows, root article slugs,
 * AND active product slugs so 404 scanner floods NEVER hit Postgres.
 */
async function getActiveRedirectMap(): Promise<Map<string, CachedRedirect>> {
  const now = Date.now();
  if (redirectMapCache && redirectMapCache.expiresAt > now) {
    return redirectMapCache.map;
  }
  if (redirectMapInFlight) return redirectMapInFlight;

  redirectMapInFlight = (async () => {
    const map = new Map<string, CachedRedirect>();
    const [redirects, articles, products] = await Promise.all([
      prisma.seoRedirect.findMany({
        where: { isActive: true },
        select: { id: true, sourcePath: true, targetPath: true, statusCode: true },
        take: 10_000,
      }),
      prisma.article.findMany({
        where: { isActive: true },
        select: { slug: true },
        take: 5_000,
      }),
      prisma.product.findMany({
        where: { isActive: true, slug: { not: null } },
        select: { slug: true },
        take: 10_000,
      }),
    ]);

    // Seed root product & article fallbacks first so explicit SeoRedirect rows override them
    for (const product of products) {
      if (!product.slug) continue;
      const rootPath = normalizeRedirectPath(`/${product.slug}`);
      if (!isReservedRootPath(rootPath)) {
        map.set(rootPath, { targetPath: `/product/${product.slug}`, statusCode: 301 });
      }
    }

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

    redirectMapCache = { expiresAt: Date.now() + REDIRECT_CACHE_TTL_MS, map };
    return map;
  })().finally(() => {
    redirectMapInFlight = null;
  });

  return redirectMapInFlight;
}

/** O(1) cached lookup (<1ms, zero DB writes on hit, zero DB reads on 404 miss). */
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
        ensureHitFlusher();
        pendingHitCounts.set(hit.id, (pendingHitCounts.get(hit.id) ?? 0) + 1);
      }
      return { targetPath: hit.targetPath, statusCode: hit.statusCode };
    }
  } catch (err) {
    logger.warn({ err, rawPath }, 'Redirect resolution lookup failed');
  }

  return null;
}
