import 'server-only';
import { cache } from 'react';
import type {
  Article,
  PagedList,
  Product,
  ProductListQuery,
  StoreBrandInfo,
  StoreCategoryInfo,
} from '@technokhan/shared';
import {
  BRANDS,
  CATEGORIES,
  categoryForRawName,
  findArticle,
  findStoreBrand,
  normalizeTaxonomyText,
  sortedArticles,
} from '@technokhan/shared';
import { apiFetch, buildQuery, isDemoMode } from '@/lib/api/client';
import {
  findLocalProduct,
  queryLocalProducts,
  relatedLocalProducts,
} from './local-query';

/**
 * Server-side catalog repository: API first, bundled catalog as fallback.
 * Used by page.tsx files, generateMetadata, generateStaticParams and the sitemap.
 * Reads are cached with ISR (5 minutes) and deduplicated per render pass via
 * `React.cache` so `generateMetadata` and `Page` never double-fetch.
 */

export type DataSource = 'api' | 'local';
export interface Sourced<T> {
  data: T;
  source: DataSource;
}

const REVALIDATE = 300;
const SERVER_TIMEOUT = 2500;
const RUNTIME_TTL_MS = 5 * 60 * 1000;

const MAX_ARTICLES_CACHE = 64;

let allProductsRuntimeCache: { expiresAt: number; value: Sourced<Product[]> } | null = null;
let allProductsInFlight: Promise<Sourced<Product[]>> | null = null;
const articlesRuntimeCache = new Map<string, { expiresAt: number; value: Article[] }>();

/** Clears the in-process XML/sitemap catalog cache on `/api/revalidate`. */
export function clearRuntimeCatalogCache(): void {
  allProductsRuntimeCache = null;
  allProductsInFlight = null;
  articlesRuntimeCache.clear();
}

/**
 * Strips heavy detail-only columns (`description`, `descriptionEn`, `specifications`,
 * `reviews`, extra gallery images) before crossing the Server → Client Component boundary.
 */
export function toCardProduct(product: Product): Product {
  return {
    ...product,
    description: '',
    descriptionEn: '',
    images: product.images.slice(0, 2),
    specifications: undefined,
    reviews: undefined,
  };
}

function pagedFromApi<T>(items: T[], pagination: PagedList<T>['pagination'] | undefined, q: {
  page?: number;
  limit?: number;
}): PagedList<T> {
  return {
    items,
    pagination: pagination ?? {
      total: items.length,
      page: q.page ?? 1,
      limit: q.limit ?? items.length,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    },
  };
}

const getProductsByKey = cache(async (serializedQuery: string): Promise<Sourced<PagedList<Product>>> => {
  const q = JSON.parse(serializedQuery) as ProductListQuery;
  if (!isDemoMode()) {
    const r = await apiFetch<Product[]>(`/products${buildQuery(q as Record<string, unknown>)}`, {
      auth: false,
      timeoutMs: SERVER_TIMEOUT,
      next: { revalidate: REVALIDATE, tags: ['products'] },
    });
    if (r.ok && Array.isArray(r.data)) {
      return { data: pagedFromApi(r.data, r.pagination, q), source: 'api' };
    }
  }
  return { data: queryLocalProducts(q), source: 'local' };
});

export function getProducts(q: ProductListQuery = {}): Promise<Sourced<PagedList<Product>>> {
  return getProductsByKey(JSON.stringify(q));
}

/**
 * Fetches all active products via the single coalesced `/products/feed-export` endpoint
 * (preventing multi-page timeouts and silent partial truncation in feeds & sitemaps).
 */
export const getAllProducts = cache(async (maxPages = 20): Promise<Sourced<Product[]>> => {
  if (maxPages === 20 && allProductsRuntimeCache && allProductsRuntimeCache.expiresAt > Date.now()) {
    return allProductsRuntimeCache.value;
  }

  if (maxPages === 20 && allProductsInFlight) {
    return allProductsInFlight;
  }

  const loader = async (): Promise<Sourced<Product[]>> => {
    if (!isDemoMode()) {
      const fast = await apiFetch<Product[]>('/products/feed-export', {
        auth: false,
        timeoutMs: 6000,
        next: { revalidate: REVALIDATE, tags: ['products'] },
      });
      if (fast.ok && Array.isArray(fast.data) && fast.data.length > 0) {
        const result: Sourced<Product[]> = { data: fast.data, source: 'api' };
        if (maxPages === 20) {
          allProductsRuntimeCache = { expiresAt: Date.now() + RUNTIME_TTL_MS, value: result };
        }
        return result;
      }
    }

    const first = await getProducts({ page: 1, limit: 100 });
    if (first.source !== 'api') {
      return { data: first.data.items, source: 'local' };
    }
    const totalPages = Math.min(first.data.pagination.totalPages, maxPages);
    if (totalPages <= 1) {
      const single = { data: first.data.items, source: 'api' as const };
      if (maxPages === 20) {
        allProductsRuntimeCache = { expiresAt: Date.now() + RUNTIME_TTL_MS, value: single };
      }
      return single;
    }
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => getProducts({ page: i + 2, limit: 100 }))
    );
    const allSucceeded = rest.every((p) => p.source === 'api');
    const items = [...first.data.items, ...rest.flatMap((page) => (page.source === 'api' ? page.data.items : []))];
    const full = { data: items, source: 'api' as const };
    // Never cache a truncated/partial result if any page timed out
    if (maxPages === 20 && allSucceeded) {
      allProductsRuntimeCache = { expiresAt: Date.now() + RUNTIME_TTL_MS, value: full };
    }
    return full;
  };

  if (maxPages === 20) {
    allProductsInFlight = loader().finally(() => {
      allProductsInFlight = null;
    });
    return allProductsInFlight;
  }
  return loader();
});

export const getProduct = cache(async (id: string): Promise<Sourced<Product> | null> => {
  if (!isDemoMode()) {
    const r = await apiFetch<Product>(`/products/${encodeURIComponent(id)}`, {
      auth: false,
      timeoutMs: SERVER_TIMEOUT,
      next: { revalidate: REVALIDATE, tags: ['products', `product:${id}`] },
    });
    if (r.ok && r.data?.id) return { data: r.data, source: 'api' };
    if (!r.ok && !r.offline && r.status !== 404) {
      // API reachable but errored: fall through to local
    }
  }
  const local = findLocalProduct(id);
  return local ? { data: local, source: 'local' } : null;
});

export const getRelatedProducts = cache(async (id: string, limit = 4): Promise<Product[]> => {
  if (!isDemoMode()) {
    const r = await apiFetch<Product[]>(`/products/${encodeURIComponent(id)}/related?limit=${limit}`, {
      auth: false,
      timeoutMs: SERVER_TIMEOUT,
      next: { revalidate: REVALIDATE, tags: ['products'] },
    });
    if (r.ok && Array.isArray(r.data) && r.data.length) return r.data;
  }
  return relatedLocalProducts(id, limit);
});

/** Returns taxonomy categories with live product counts (bundled fallback). */
export const getStoreCategories = cache(async (): Promise<StoreCategoryInfo[]> => {
  if (!isDemoMode()) {
    const result = await apiFetch<StoreCategoryInfo[]>('/products/categories/details', { auth: false, timeoutMs: SERVER_TIMEOUT, next: { revalidate: REVALIDATE, tags: ['categories'] } });
    if (result.ok && Array.isArray(result.data) && result.data.length) return result.data;
  }
  return CATEGORIES.map((category) => ({
    slug: category.id as string,
    name: category.name,
    description: category.description,
    image: category.image,
    productCount: 0,
  }));
});

/** Returns brands present in the catalog with counts (bundled fallback). */
export const getStoreBrands = cache(async (): Promise<StoreBrandInfo[]> => {
  if (!isDemoMode()) {
    const result = await apiFetch<StoreBrandInfo[]>('/products/brands/list', { auth: false, timeoutMs: SERVER_TIMEOUT, next: { revalidate: REVALIDATE, tags: ['brands'] } });
    if (result.ok && Array.isArray(result.data) && result.data.length) return result.data;
  }
  return BRANDS.map((brand) => ({ ...brand, productCount: 0 }));
});

const getArticlesByKey = cache(async (serializedOptions: string): Promise<Article[]> => {
  const hit = articlesRuntimeCache.get(serializedOptions);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const options = JSON.parse(serializedOptions) as { category?: string; search?: string; limit?: number };
  if (!isDemoMode()) {
    const result = await apiFetch<Article[]>(`/articles${buildQuery(options as Record<string, unknown>)}`, { auth: false, timeoutMs: SERVER_TIMEOUT, next: { revalidate: REVALIDATE, tags: ['articles'] } });
    if (result.ok && Array.isArray(result.data)) {
      if (articlesRuntimeCache.size >= MAX_ARTICLES_CACHE) {
        const oldest = articlesRuntimeCache.keys().next().value;
        if (oldest !== undefined) articlesRuntimeCache.delete(oldest);
      }
      articlesRuntimeCache.set(serializedOptions, {
        expiresAt: Date.now() + RUNTIME_TTL_MS,
        value: result.data,
      });
      return result.data;
    }
  }
  const search = options.search?.toLocaleLowerCase('fa');
  return sortedArticles()
    .filter((article) => !options.category || article.category === options.category)
    .filter((article) => !search || `${article.title} ${article.excerpt} ${article.tags.join(' ')}`.toLocaleLowerCase('fa').includes(search))
    .slice(0, options.limit ?? 12)
    .map((article) => ({ ...article, body: [] }));
});

/** Lists magazine articles newest-first with optional category/search filtering. */
export function getArticles(options: { category?: string; search?: string; limit?: number } = {}): Promise<Article[]> {
  return getArticlesByKey(JSON.stringify(options));
}

/** Finds one article by its canonical slug. */
export const getArticle = cache(async (slug: string): Promise<Article | null> => {
  if (!isDemoMode()) {
    const result = await apiFetch<Article>(`/articles/${encodeURIComponent(slug)}`, { auth: false, timeoutMs: SERVER_TIMEOUT, next: { revalidate: REVALIDATE, tags: ['articles', `article:${slug}`] } });
    if (result.ok && result.data?.slug) return result.data;
  }
  return findArticle(slug) ?? null;
});

/** Resolves a legacy WordPress URL, slug-change 301, or custom admin redirect. */
export const resolveSeoRedirect = cache(
  async (path: string): Promise<{ targetPath: string; statusCode: number } | null> => {
    if (isDemoMode()) return null;
    const result = await apiFetch<{ targetPath: string; statusCode: number } | null>(
      `/seo/redirects/resolve?path=${encodeURIComponent(path)}`,
      {
        auth: false,
        timeoutMs: 1800,
        next: { revalidate: 60, tags: ['redirects'] },
      }
    );
    if (result.ok && result.data?.targetPath) return result.data;
    return null;
  }
);

/** Loads specific products by slug or ID (used for article → product internal linking). */
export const getProductsBySlugsOrIds = cache(async (keys: string[], limit = 6): Promise<Product[]> => {
  const uniqueKeys = [...new Set(keys.filter(Boolean))].slice(0, limit);
  if (uniqueKeys.length === 0) return [];
  const results = await Promise.all(uniqueKeys.map((key) => getProduct(key)));
  return results
    .filter((item): item is Sourced<Product> => Boolean(item?.data && item.data.isActive !== false))
    .map((item) => toCardProduct(item.data));
});

/** Finds in-stock alternatives in the same canonical category for out-of-stock product pages. */
export const getInStockAlternatives = cache(async (product: Product, limit = 4): Promise<Product[]> => {
  const tax = categoryForRawName(product.category);
  const categoryKey = tax?.slug ?? product.category;
  const sameCategory = await getProducts({ category: categoryKey, inStock: true, limit: limit + 2 });
  const filtered = sameCategory.data.items.filter((item) => item.id !== product.id && item.stock > 0);
  if (filtered.length >= 2) {
    return filtered.slice(0, limit).map(toCardProduct);
  }
  const generalInStock = await getProducts({ inStock: true, limit: limit + 4 });
  const merged = [
    ...filtered,
    ...generalInStock.data.items.filter(
      (item) => item.id !== product.id && !filtered.some((f) => f.id === item.id)
    ),
  ];
  return merged.slice(0, limit).map(toCardProduct);
});

/** Finds magazine articles relevant to a product, category, or brand for bidirectional internal linking. */
export const getRelatedArticlesForTopic = cache(
  async (topicTerms: Array<string | null | undefined>, limit = 3, excludeSlug?: string): Promise<Article[]> => {
    const articles = await getArticles({ limit: 80 });
    const needles = topicTerms
      .filter((t): t is string => Boolean(t && t.trim()))
      .flatMap((t) => {
        const norm = normalizeTaxonomyText(t);
        const brand = findStoreBrand(t);
        return brand
          ? [norm, normalizeTaxonomyText(brand.name), normalizeTaxonomyText(brand.nameFa)]
          : [norm];
      })
      .filter((t) => t.length >= 2);

    if (needles.length === 0) {
      return articles.filter((a) => a.slug !== excludeSlug).slice(0, limit);
    }

    const scored = articles
      .filter((a) => a.slug !== excludeSlug)
      .map((article) => {
        const hay = normalizeTaxonomyText(
          `${article.title} ${article.excerpt} ${article.tags.join(' ')} ${article.slug.replace(/-/g, ' ')}`
        );
        let score = 0;
        for (const needle of needles) {
          if (hay.includes(needle)) score += needle.includes(' ') ? 8 : 5;
        }
        return { article, score };
      });

    const matches = scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((s) => s.article);

    if (matches.length >= limit) return matches.slice(0, limit);
    const fillers = articles.filter(
      (a) => a.slug !== excludeSlug && !matches.some((m) => m.slug === a.slug)
    );
    return [...matches, ...fillers].slice(0, limit);
  }
);
