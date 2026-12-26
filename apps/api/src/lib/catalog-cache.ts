import { prisma } from './prisma';

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const MAX_CACHE_ENTRIES = 128;

const catalogStore = new Map<string, CacheEntry<unknown>>();
const catalogInFlight = new Map<string, Promise<unknown>>();
const articleStore = new Map<string, CacheEntry<unknown>>();
const articleInFlight = new Map<string, Promise<unknown>>();

const initialProductFindMany = prisma.product.findMany;
const initialProductFindFirst = prisma.product.findFirst;
const initialProductGroupBy = prisma.product.groupBy;
const initialArticleFindMany = prisma.article.findMany;
const initialArticleFindFirst = prisma.article.findFirst;

export function isProductPrismaMocked(): boolean {
  return (
    prisma.product.findMany !== initialProductFindMany ||
    prisma.product.findFirst !== initialProductFindFirst ||
    prisma.product.groupBy !== initialProductGroupBy
  );
}

export function isArticlePrismaMocked(): boolean {
  return (
    prisma.article.findMany !== initialArticleFindMany ||
    prisma.article.findFirst !== initialArticleFindFirst
  );
}

async function readThrough<T>(
  store: Map<string, CacheEntry<unknown>>,
  inFlight: Map<string, Promise<unknown>>,
  bypass: boolean,
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  if (bypass) return loader();

  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    // Refresh insertion order for basic LRU behavior
    store.delete(key);
    store.set(key, hit);
    return hit.value as T;
  }

  // Coalesce concurrent cache misses into a single in-flight DB query (prevents thundering herds)
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = loader()
    .then((value) => {
      if (store.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) store.delete(oldestKey);
      }
      store.set(key, { expiresAt: Date.now() + ttlMs, value });
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

/** Short-lived coalesced in-memory cache for public catalog reads; auto-bypasses when Prisma is mocked in tests. */
export function cachedCatalogRead<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  return readThrough(catalogStore, catalogInFlight, isProductPrismaMocked(), key, ttlMs, loader);
}

/** Short-lived coalesced in-memory cache for public magazine reads; auto-bypasses when Prisma is mocked in tests. */
export function cachedArticleRead<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  return readThrough(articleStore, articleInFlight, isArticlePrismaMocked(), key, ttlMs, loader);
}

/** Clears cached product lists, featured items, categories, and brands after catalog/stock mutations. */
export function invalidateCatalogCache(): void {
  catalogStore.clear();
  catalogInFlight.clear();
}

/** Clears cached magazine feeds after article mutations. */
export function invalidateArticleCache(): void {
  articleStore.clear();
  articleInFlight.clear();
}
