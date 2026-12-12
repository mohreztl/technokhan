import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { STORE_CATEGORIES, findStoreCategory } from '@technokhan/shared';
import { ShopClient } from '@/components/storefront/shop-client';
import {
  getProducts,
  getRelatedArticlesForTopic,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, categoryPageJsonLd } from '@/lib/seo';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export function generateStaticParams() {
  return STORE_CATEGORIES.map((category) => ({ slug: category.slug }));
}

/** Category-specific metadata resolved from the store taxonomy, with query-param noindex guard. */
export async function generateMetadata({ params, searchParams }: CategoryPageProps): Promise<Metadata> {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const index = shopQueryToSearchParams(parseShopQuery(rawQuery)) === '';
  const robots = {
    index,
    follow: true,
    googleBot: { index, follow: true, 'max-video-preview': -1 as const, 'max-image-preview': 'large' as const, 'max-snippet': -1 as const },
  };

  const category = findStoreCategory(slug);
  if (!category) {
    const name = decodeURIComponent(slug);
    const { data } = await getProducts({ category: name, limit: 1 });
    if (!data.pagination?.total) return { title: 'دسته‌بندی پیدا نشد', robots: { index: false, follow: false } };
    const description = `خرید ${name} اورجینال از تکنو خان با ضمانت اصالت کالا، فیلتر برند و قیمت و ارسال سریع.`;
    return {
      title: `خرید ${name} | قیمت و مشخصات`,
      description,
      alternates: { canonical: `/category/${encodeURIComponent(name)}` },
      robots,
      openGraph: { title: `خرید ${name} | تکنو خان`, description, url: `/category/${encodeURIComponent(name)}` },
    };
  }
  const description = `خرید ${category.name} اورجینال از تکنو خان؛ ${category.description} مشاهده قیمت روز، فیلتر برند و مقایسه مشخصات فنی.`;
  return {
    title: `خرید ${category.name} | قیمت و مدل‌های اورجینال`,
    description,
    keywords: [...category.keywords, 'گجت اورجینال', 'تکنو خان'],
    alternates: { canonical: `/category/${category.slug}` },
    robots,
    openGraph: {
      title: `خرید ${category.name} | تکنو خان`,
      description,
      url: `/category/${category.slug}`,
      ...(category.image ? { images: [{ url: category.image, alt: category.name }] } : {}),
    },
    twitter: { card: 'summary_large_image', title: `خرید ${category.name}`, description, ...(category.image ? { images: [category.image] } : {}) },
  };
}

/** Product category route backed by the store taxonomy, filter engine, and editorial internal links. */
export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = decodeURIComponent(slug);
  const category = findStoreCategory(decoded);

  // Legacy bundled ids and raw Sepidar Arabic/Persian category names consolidate onto the canonical Latin slug
  if (category && category.slug !== decoded) {
    permanentRedirect(`/category/${category.slug}`);
  }

  const name = category?.name ?? decoded;
  const query = { ...parseShopQuery(rawQuery), category: category?.slug ?? decoded };
  const [products, categories, brands, relatedArticles] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
    getRelatedArticlesForTopic([name, category?.slug, ...(category?.keywords ?? [])], 3),
  ]);

  if (!category && !products.data.pagination?.total) notFound();

  const lockedCategory = { id: category?.slug ?? decoded, name, description: category?.description };
  return (
    <>
      <ShopClient
        initialProducts={{ ...products.data, items: products.data.items.map(toCardProduct) }}
        categories={categories.map((c) => ({ id: c.slug, name: c.name }))}
        brands={brands}
        initialQuery={query}
        lockedCategory={lockedCategory}
      />

      {relatedArticles.length > 0 && (
        <section aria-labelledby="category-buying-guides" className="container-custom pb-12">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="category-buying-guides" className="text-xl font-black text-foreground">
                  راهنمای خرید و مقالات تخصصی {name}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  پیش از انتخاب مدل نهایی، نکات فنی و مقایسه مدل‌ها را در مجله تکنو خان بخوانید.
                </p>
              </div>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline"
              >
                همه مطالب مجله
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {relatedArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/blog/${article.slug}`}
                  className="group rounded-2xl border border-border bg-background p-4 transition-colors hover:border-secondary/60"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {article.category}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold leading-6 text-foreground group-hover:text-secondary">
                    {article.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {article.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <JsonLd data={categoryPageJsonLd(lockedCategory, products.data.items)} />
    </>
  );
}
