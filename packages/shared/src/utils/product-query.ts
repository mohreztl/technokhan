import type { Product, ProductListQuery } from '../types';
import { discountPercent, effectivePrice } from './pricing';
import {
  brandQueryValues,
  categoryQueryValues,
  findStoreBrand,
  findStoreCategory,
  normalizeTaxonomyText,
} from '../data/taxonomy';

/** Raw category values a query entry covers: taxonomy slugs expand to their match list. */
function expandCategoryFilter(value: string): Set<string> {
  const tax = findStoreCategory(value);
  const raw = tax ? categoryQueryValues(tax) : [value];
  return new Set(raw.map((c) => normalizeTaxonomyText(c)));
}

/** Raw brand values a query entry covers: taxonomy ids/names expand across aliases. */
function expandBrandFilter(value: string): Set<string> {
  const tax = findStoreBrand(value);
  const raw = tax ? brandQueryValues(tax) : [value];
  return new Set(raw.map((b) => normalizeTaxonomyText(b)));
}

/** Normalizes Arabic/Persian letter variants and whitespace for catalog search. */
export function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[‌‏‎]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Requires every search term to occur in the normalized haystack. */
export function matchesSearchText(haystack: string[], needle?: string): boolean {
  if (!needle) return true;
  const terms = normalizeSearchText(needle).split(' ').filter(Boolean);
  const hay = normalizeSearchText(haystack.filter(Boolean).join(' '));
  return terms.every((term) => hay.includes(term));
}

function sortProducts(items: Product[], sortBy = 'createdAt', sortOrder: 'asc' | 'desc' = 'desc'): Product[] {
  const direction = sortOrder === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const aAvailable = a.stock > 0 ? 1 : 0;
    const bAvailable = b.stock > 0 ? 1 : 0;
    if (aAvailable !== bAvailable) return bAvailable - aAvailable;
    switch (sortBy) {
      case 'price': return (effectivePrice(a) - effectivePrice(b)) * direction;
      case 'rating': return ((a.rating ?? 0) - (b.rating ?? 0)) * direction;
      case 'name': return a.name.localeCompare(b.name, 'fa') * direction;
      case 'popular': return ((a.salesCount ?? 0) - (b.salesCount ?? 0)) * direction;
      case 'discount': return (discountPercent(a) - discountPercent(b)) * direction;
      default: return (new Date(a.createdAt as string).getTime() - new Date(b.createdAt as string).getTime()) * direction;
    }
  });
}

/** Applies the complete storefront query to products without I/O. */
export function filterProducts(source: Product[], q: ProductListQuery = {}): Product[] {
  let items = source.filter((product) => product.isActive !== false);
  if (q.categories?.length) {
    const wanted = new Set(q.categories.flatMap((c) => [...expandCategoryFilter(c)]));
    items = items.filter((product) => wanted.has(normalizeTaxonomyText(product.category ?? '')));
  } else if (q.category) {
    const wanted = expandCategoryFilter(q.category);
    items = items.filter((product) => wanted.has(normalizeTaxonomyText(product.category ?? '')));
  }
  if (q.brands?.length) {
    const wanted = new Set(q.brands.flatMap((b) => [...expandBrandFilter(b)]));
    items = items.filter((product) => product.brand && wanted.has(normalizeTaxonomyText(product.brand)));
  } else if (q.brand) {
    const wanted = expandBrandFilter(q.brand);
    items = items.filter((product) => product.brand && wanted.has(normalizeTaxonomyText(product.brand)));
  }
  if (q.features?.length) {
    items = items.filter((product) => q.features!.every((feature) => matchesSearchText([...(product.features ?? []), ...(product.tags ?? [])], feature)));
  }
  if (q.featured !== undefined) items = items.filter((product) => product.featured === q.featured);
  if (q.editorChoice !== undefined) items = items.filter((product) => (product.editorChoice ?? false) === q.editorChoice);
  if (q.deals) items = items.filter((product) => product.discountPrice !== undefined && product.discountPrice < product.price);
  if (q.minDiscount !== undefined) items = items.filter((product) => discountPercent(product) >= q.minDiscount!);
  if (q.minReviews !== undefined) items = items.filter((product) => (product.reviewCount ?? 0) >= q.minReviews!);
  if (q.inStock) items = items.filter((product) => product.stock > 0);
  if (q.minPrice !== undefined) items = items.filter((product) => effectivePrice(product) >= q.minPrice!);
  if (q.maxPrice !== undefined) items = items.filter((product) => effectivePrice(product) <= q.maxPrice!);
  if (q.minRating !== undefined) items = items.filter((product) => (product.rating ?? 0) >= q.minRating!);
  if (q.search) {
    items = items.filter((product) => matchesSearchText([
      product.name,
      product.nameEn,
      product.sku ?? '',
      product.brand ?? '',
      product.shortDescription ?? '',
      product.description,
      ...(product.tags ?? []),
      ...(product.features ?? []),
      ...(product.specifications ?? []).flatMap((specification) => [specification.label, specification.value]),
    ], q.search));
  }
  return sortProducts(items, q.sortBy, q.sortOrder);
}
