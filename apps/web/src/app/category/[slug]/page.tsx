import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, Award, BookOpen, ChevronDown, HelpCircle, Layers } from 'lucide-react';
import { STORE_CATEGORIES, findStoreCategory, toPersianDigits } from '@technokhan/shared';
import { ShopClient } from '@/components/storefront/shop-client';
import { CategorySeoGuide } from '@/components/storefront/category-seo-guide';
import {
  getProducts,
  getRelatedArticlesForTopic,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, categoryPageJsonLd, resolveCatalogIndexation } from '@/lib/seo';
import { safeDecodeURIComponent } from '@/lib/site';
import {
  buildCategoryFaqItems,
  clampMetaDescription,
  clampMetaTitle,
  extractActiveBrandsFromProducts,
  getRelatedCategoriesForSlug,
} from '@/lib/seo-linking';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export function generateStaticParams() {
  return STORE_CATEGORIES.map((category) => ({ slug: category.slug }));
}

/** Category-specific metadata resolved from the store taxonomy, indexing pure pagination while keeping filters noindex. */
export async function generateMetadata({ params, searchParams }: CategoryPageProps): Promise<Metadata> {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) return { title: 'دسته‌بندی پیدا نشد' };

  const category = findStoreCategory(decoded);
  const basePath = category ? `/category/${category.slug}` : `/category/${encodeURIComponent(decoded)}`;
  const { index, canonical, page } = resolveCatalogIndexation(rawQuery, basePath);
  const pageSuffix = page > 1 ? ` — صفحه ${toPersianDigits(page)}` : '';
  const robots = {
    index,
    follow: true,
    googleBot: { index, follow: true, 'max-video-preview': -1 as const, 'max-image-preview': 'large' as const, 'max-snippet': -1 as const },
  };

  if (!category) {
    const { data } = await getProducts({ category: decoded, limit: 1 });
    if (!data.pagination?.total) return { title: 'دسته‌بندی پیدا نشد' };
    const description = clampMetaDescription(
      `خرید ${decoded} اورجینال از تکنو خان با تضمین اصالت، قیمت روز و ارسال سریع.`,
      122
    );
    return {
      title: clampMetaTitle(`خرید ${decoded} | قیمت و مشخصات${pageSuffix}`, 46),
      description,
      alternates: { canonical },
      robots,
      openGraph: { title: `خرید ${decoded} | تکنو خان`, description, url: canonical },
    };
  }
  const description = clampMetaDescription(
    `خرید ${category.name} با قیمت روز و ضمانت سلامت؛ ${category.description}`,
    122
  );
  const title = clampMetaTitle(`خرید ${category.name}${pageSuffix} | قیمت روز`, 46);
  return {
    title,
    description,
    keywords: [...category.keywords, 'گجت اورجینال', 'تکنو خان'],
    alternates: { canonical },
    robots,
    openGraph: {
      title: `خرید ${category.name} | تکنو خان`,
      description,
      url: canonical,
      ...(category.image ? { images: [{ url: category.image, alt: category.name }] } : {}),
    },
    twitter: { card: 'summary_large_image', title: `خرید ${category.name}`, description, ...(category.image ? { images: [category.image] } : {}) },
  };
}

/** Product category route backed by the store taxonomy, filter engine, multi-hub internal links, and visible FAQ schema. */
export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) notFound();
  const category = findStoreCategory(decoded);

  // Legacy bundled ids and raw Sepidar Arabic/Persian category names consolidate onto the canonical Latin slug
  if (category && category.slug !== decoded) {
    permanentRedirect(`/category/${category.slug}`);
  }

  const parsedQuery = parseShopQuery(rawQuery);
  const isCanonicalUnfiltered = shopQueryToSearchParams(parsedQuery) === '';
  const name = category?.name ?? decoded;
  const canonicalSlug = category?.slug ?? decoded;
  const { canonical } = resolveCatalogIndexation(rawQuery, `/category/${canonicalSlug}`);
  const query = { ...parsedQuery, category: canonicalSlug };
  const [products, categories, brands, relatedArticles] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
    getRelatedArticlesForTopic([name, category?.slug, ...(category?.keywords ?? [])], 3),
  ]);

  if (!category && !products.data.pagination?.total) notFound();

  const lockedCategory = { id: canonicalSlug, name, description: category?.description };
  const activeBrands = extractActiveBrandsFromProducts(products.data.items, 8);
  const siblingCategories = getRelatedCategoriesForSlug(canonicalSlug, 5);
  const totalCount = products.data.pagination?.total ?? products.data.items.length;
  const faqItems =
    isCanonicalUnfiltered && category
      ? buildCategoryFaqItems(
          category,
          activeBrands.map((b) => b.brand.nameFa),
          totalCount
        )
      : undefined;

  return (
    <>
      <ShopClient
        initialProducts={{ ...products.data, items: products.data.items.map(toCardProduct) }}
        categories={categories.map((c) => ({ id: c.slug, name: c.name }))}
        brands={brands}
        initialQuery={query}
        lockedCategory={lockedCategory}
      />

      {isCanonicalUnfiltered && <CategorySeoGuide slug={canonicalSlug} />}

      {/* Multi-Hub Internal Linking: Active Brands in Category + Complementary Sibling Categories */}
      <section aria-labelledby="category-seo-hubs" className="container-custom pb-8">
        <div className="grid gap-5 lg:grid-cols-2">
          {activeBrands.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="category-seo-hubs" className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Award className="size-4 text-secondary" aria-hidden="true" />
                  برندهای محبوب در دسته {name}
                </h2>
                <Link href="/brands" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  همه برندها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeBrands.map(({ brand, count }) => (
                  <Link
                    key={brand.id}
                    href={`/brand/${brand.id}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>{brand.nameFa}</span>
                    <span className="text-[11px] text-muted-foreground" dir="ltr">
                      ({brand.name})
                    </span>
                    {count > 1 && (
                      <span className="rounded-md bg-secondary/10 px-1.5 py-0.5 text-[10px] font-bold text-secondary tabular-nums">
                        {toPersianDigits(count)}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {siblingCategories.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Layers className="size-4 text-secondary" aria-hidden="true" />
                  دسته‌بندی‌های مکمل {name}
                </h2>
                <Link href="/categories" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  همه دسته‌ها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {siblingCategories.map((sibling) => (
                  <Link
                    key={sibling.slug}
                    href={`/category/${sibling.slug}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>خرید {sibling.name}</span>
                    <ArrowLeft className="size-3 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {relatedArticles.length > 0 && (
        <section aria-labelledby="category-buying-guides" className="container-custom pb-8">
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

      {faqItems && faqItems.length > 0 && (
        <section aria-labelledby="category-faq-heading" className="container-custom pb-12">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <h2 id="category-faq-heading" className="inline-flex items-center gap-2 text-lg font-black text-foreground">
              <HelpCircle className="size-5 text-secondary" aria-hidden="true" />
              سوالات متداول خرید {name}
            </h2>
            <div className="mt-4 divide-y divide-border">
              {faqItems.map((item) => (
                <details key={item.id} className="group py-3.5 first:pt-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-foreground">
                    <span>{item.question}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-2.5 text-xs leading-7 text-muted-foreground sm:text-sm">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <JsonLd data={categoryPageJsonLd(lockedCategory, products.data.items, faqItems, canonical)} />
    </>
  );
}
