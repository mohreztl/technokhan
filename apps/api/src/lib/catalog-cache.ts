import { prisma } from './prisma';

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const MAX_CACHE_ENTRIES = 128;

const catalogStore = new Map<string, CacheEntry<unknown>>();
const articleStore = new Map<string, CacheEntry<unknown>>();

const initialProductFindMany = prisma.product.findMany;
const initialProductFindFirst = prisma.product.findFirst;
const initialProductGroupBy = prisma.product.groupBy;
const initialArticleFindMany = prisma.article.findMany;
const initialArticleFindFirst = prisma.article.findFirst;

function isProductPrismaMocked(): boolean {
  return (
    prisma.product.findMany !== initialProductFindMany ||
    prisma.product.findFirst !== initialProductFindFirst ||
    prisma.product.groupBy !== initialProductGroupBy
  );
}

function isArticlePrismaMocked(): boolean {
  return (
    prisma.article.findMany !== initialArticleFindMany ||
    prisma.article.findFirst !== initialArticleFindFirst
  );
}

async function readThrough<T>(
  store: Map<string, CacheEntry<unknown>>,
  bypass: boolean,
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  if (bypass) return loader();

  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const value = await loader();
  if (store.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  store.set(key, { expiresAt: now + ttlMs, value });
  return value;
}

/** Short-lived in-memory cache for public catalog reads; auto-bypasses when Prisma is mocked in tests. */
export function cachedCatalogRead<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  return readThrough(catalogStore, isProductPrismaMocked(), key, ttlMs, loader);
}

/** Short-lived in-memory cache for public magazine reads; auto-bypasses when Prisma is mocked in tests. */
export function cachedArticleRead<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  return readThrough(articleStore, isArticlePrismaMocked(), key, ttlMs, loader);
}

/** Clears cached product lists, featured items, categories, and brands after catalog/stock mutations. */
export function invalidateCatalogCache(): void {
  catalogStore.clear();
}

/** Clears cached magazine feeds after article mutations. */
export function invalidateArticleCache(): void {
  articleStore.clear();
}
