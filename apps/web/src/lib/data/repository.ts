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
import { BRANDS, CATEGORIES, findArticle, sortedArticles } from '@technokhan/shared';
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

/** Fetches all active products across API pages (falls back to bundled catalog). */
export const getAllProducts = cache(async (maxPages = 20): Promise<Sourced<Product[]>> => {
  const first = await getProducts({ page: 1, limit: 100 });
  if (first.source !== 'api') {
    return { data: first.data.items, source: 'local' };
  }
  const totalPages = Math.min(first.data.pagination.totalPages, maxPages);
  if (totalPages <= 1) {
    return { data: first.data.items, source: 'api' };
  }
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) => getProducts({ page: i + 2, limit: 100 }))
  );
  const items = [...first.data.items, ...rest.flatMap((page) => (page.source === 'api' ? page.data.items : []))];
  return { data: items, source: 'api' };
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
  const options = JSON.parse(serializedOptions) as { category?: string; search?: string; limit?: number };
  if (!isDemoMode()) {
    const result = await apiFetch<Article[]>(`/articles${buildQuery(options as Record<string, unknown>)}`, { auth: false, timeoutMs: SERVER_TIMEOUT, next: { revalidate: REVALIDATE, tags: ['articles'] } });
    if (result.ok && Array.isArray(result.data)) return result.data;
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
