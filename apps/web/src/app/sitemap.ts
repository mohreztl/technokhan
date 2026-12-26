import type { MetadataRoute } from 'next';
import { getAllProducts, getArticles, getStoreBrands, getStoreCategories } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Canonical sitemap covering the public TechnoKhan storefront, clean taxonomy categories, brands, products, and magazine. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const staticEvergreenDate = new Date('2026-12-26T00:00:00Z');
  const [productsResult, categories, brands, articles] = await Promise.all([
    getAllProducts(),
    getStoreCategories(),
    getStoreBrands(),
    getArticles({ limit: 200 }),
  ]);

  const latestCatalogTime = productsResult.data.reduce((max, p) => {
    const t = p.updatedAt ? new Date(p.updatedAt).getTime() : 0;
    return Number.isFinite(t) && t > max ? t : max;
  }, staticEvergreenDate.getTime());
  const catalogLastMod = new Date(latestCatalogTime);

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/shop`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/categories`, lastModified: catalogLastMod, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/brands`, lastModified: catalogLastMod, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/blog`, lastModified: catalogLastMod, changeFrequency: 'daily', priority: 0.85 },
    { url: `${base}/about`, lastModified: staticEvergreenDate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/contact`, lastModified: staticEvergreenDate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/faq`, lastModified: staticEvergreenDate, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/track`, lastModified: staticEvergreenDate, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, lastModified: staticEvergreenDate, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: staticEvergreenDate, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // Only emit canonical Latin category slugs so raw percent-encoded Sepidar strings never pollute Search Console
  const categoryPages: MetadataRoute.Sitemap = categories
    .filter((category) => /^[a-z0-9-]+$/i.test(category.slug))
    .map((category) => ({
      url: `${base}/category/${encodeURIComponent(category.slug)}`,
      lastModified: catalogLastMod,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

  const brandPages: MetadataRoute.Sitemap = brands
    .filter((brand) => /^[a-z0-9-]+$/i.test(brand.id))
    .map((brand) => ({
      url: `${base}/brand/${encodeURIComponent(brand.id)}`,
      lastModified: catalogLastMod,
      changeFrequency: 'weekly',
      priority: 0.75,
    }));

  const productPages: MetadataRoute.Sitemap = productsResult.data
    .filter((product) => product.isActive !== false && !(product.slug ?? '').includes('%'))
    .map((product) => ({
      url: `${base}/product/${encodeURIComponent(product.slug ?? product.id)}`,
      lastModified: product.updatedAt ? new Date(product.updatedAt) : catalogLastMod,
      changeFrequency: product.stock > 0 ? 'daily' : 'weekly',
      priority: product.stock > 0 ? 0.85 : 0.7,
    }));

  const articlePages: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${base}/blog/${encodeURIComponent(article.slug)}`,
    lastModified: new Date(article.updatedAt ?? article.publishedAt),
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...staticPages, ...categoryPages, ...brandPages, ...productPages, ...articlePages];
}
