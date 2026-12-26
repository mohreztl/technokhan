import type { MetadataRoute } from 'next';
import { categoryForRawName, effectivePrice, findStoreBrand } from '@technokhan/shared';
import { getAllProducts, getArticles, getStoreBrands, getStoreCategories } from '@/lib/data/repository';
import { absoluteUrl, siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Canonical sitemap covering the public TechnoKhan storefront, categories, brands, priced products, and magazine with image extensions. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [productsResult, categories, brands, articles] = await Promise.all([
    getAllProducts(),
    getStoreCategories(),
    getStoreBrands(),
    getArticles({ limit: 200 }),
  ]);

  const activePricedProducts = productsResult.data.filter(
    (product) =>
      product.isActive !== false &&
      effectivePrice(product) > 0 &&
      !(product.slug ?? '').includes('%')
  );

  // Per-category and per-brand accurate lastModified timestamps
  const categoryLastModMap = new Map<string, number>();
  const brandLastModMap = new Map<string, number>();
  let latestCatalogTime = 0;

  for (const p of activePricedProducts) {
    const t = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
    if (!Number.isFinite(t) || t <= 0) continue;
    if (t > latestCatalogTime) latestCatalogTime = t;

    const catSlug = categoryForRawName(p.category)?.slug ?? p.category;
    if (catSlug && t > (categoryLastModMap.get(catSlug) ?? 0)) {
      categoryLastModMap.set(catSlug, t);
    }
    if (p.brand) {
      const brandId = findStoreBrand(p.brand)?.id ?? p.brand.toLowerCase().trim();
      if (t > (brandLastModMap.get(brandId) ?? 0)) {
        brandLastModMap.set(brandId, t);
      }
    }
  }

  const latestArticleTime = articles.reduce((max, a) => {
    const t = new Date(a.updatedAt ?? a.publishedAt).getTime();
    return Number.isFinite(t) && t > max ? t : max;
  }, 0);

  const catalogLastMod = latestCatalogTime > 0 ? new Date(latestCatalogTime) : new Date();
  const blogLastMod = latestArticleTime > 0 ? new Date(latestArticleTime) : catalogLastMod;

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/shop`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/categories`, lastModified: catalogLastMod, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/brands`, lastModified: catalogLastMod, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/blog`, lastModified: blogLastMod, changeFrequency: 'daily', priority: 0.85 },
    { url: `${base}/about`, lastModified: blogLastMod, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/contact`, lastModified: blogLastMod, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/faq`, lastModified: blogLastMod, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/track`, lastModified: blogLastMod, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, lastModified: blogLastMod, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: blogLastMod, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = categories
    .filter((category) => /^[a-z0-9-]+$/i.test(category.slug) && category.productCount > 0)
    .map((category) => {
      const mod = categoryLastModMap.get(category.slug);
      return {
        url: `${base}/category/${encodeURIComponent(category.slug)}`,
        lastModified: mod ? new Date(mod) : catalogLastMod,
        changeFrequency: 'weekly',
        priority: 0.8,
      };
    });

  const brandPages: MetadataRoute.Sitemap = brands
    .filter((brand) => /^[a-z0-9-]+$/i.test(brand.id) && brand.productCount > 0)
    .map((brand) => {
      const mod = brandLastModMap.get(brand.id);
      return {
        url: `${base}/brand/${encodeURIComponent(brand.id)}`,
        lastModified: mod ? new Date(mod) : catalogLastMod,
        changeFrequency: 'weekly',
        priority: 0.75,
      };
    });

  const productPages: MetadataRoute.Sitemap = activePricedProducts.map((product) => {
    const primaryImage = product.images[0]?.trim() ? absoluteUrl(product.images[0]!) : undefined;
    return {
      url: `${base}/product/${encodeURIComponent(product.slug ?? product.id)}`,
      lastModified: product.updatedAt ? new Date(product.updatedAt) : catalogLastMod,
      changeFrequency: product.stock > 0 ? 'daily' : 'weekly',
      priority: product.stock > 0 ? 0.85 : 0.7,
      ...(primaryImage ? { images: [primaryImage] } : {}),
    };
  });

  const articlePages: MetadataRoute.Sitemap = articles.map((article) => {
    const cover = article.cover?.trim() ? absoluteUrl(article.cover) : undefined;
    return {
      url: `${base}/blog/${encodeURIComponent(article.slug)}`,
      lastModified: new Date(article.updatedAt ?? article.publishedAt),
      changeFrequency: 'monthly',
      priority: 0.75,
      ...(cover ? { images: [cover] } : {}),
    };
  });

  return [...staticPages, ...categoryPages, ...brandPages, ...productPages, ...articlePages];
}
