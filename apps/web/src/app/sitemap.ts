import type { MetadataRoute } from 'next';
import { getAllProducts, getArticles, getStoreBrands, getStoreCategories } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

export const revalidate = 3600;

/** Canonical sitemap covering the public TechnoKhan storefront, categories, brands, products, and magazine. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const [productsResult, categories, brands, articles] = await Promise.all([
    getAllProducts(),
    getStoreCategories(),
    getStoreBrands(),
    getArticles({ limit: 50 }),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/brands`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/faq`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/track`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  const categoryPages: MetadataRoute.Sitemap = categories.map((category) => ({
    url: `${base}/category/${encodeURIComponent(category.slug)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const brandPages: MetadataRoute.Sitemap = brands.map((brand) => ({
    url: `${base}/brand/${encodeURIComponent(brand.id)}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = productsResult.data
    .filter((product) => product.isActive !== false)
    .map((product) => ({
      url: `${base}/product/${encodeURIComponent(product.slug ?? product.id)}`,
      lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

  const articlePages: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${base}/blog/${encodeURIComponent(article.slug)}`,
    lastModified: new Date(article.updatedAt ?? article.publishedAt),
    changeFrequency: 'yearly',
    priority: 0.7,
  }));

  return [...staticPages, ...categoryPages, ...brandPages, ...productPages, ...articlePages];
}
