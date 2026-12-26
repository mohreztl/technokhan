import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, Award, BookOpen, ChevronDown, HelpCircle, Layers } from 'lucide-react';
import { STORE_BRANDS, findStoreBrand, toPersianDigits } from '@technokhan/shared';
import { ShopClient } from '@/components/storefront/shop-client';
import {
  getProducts,
  getRelatedArticlesForTopic,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, brandPageJsonLd, resolveCatalogIndexation } from '@/lib/seo';
import { safeDecodeURIComponent } from '@/lib/site';
import {
  buildBrandFaqItems,
  clampMetaDescription,
  clampMetaTitle,
  extractActiveCategoriesFromProducts,
  getPeerBrands,
} from '@/lib/seo-linking';

interface BrandPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export function generateStaticParams() {
  return STORE_BRANDS.map((brand) => ({ slug: brand.id }));
}

/** Brand-specific metadata indexing pure pagination while keeping faceted filters noindex. */
export async function generateMetadata({ params, searchParams }: BrandPageProps): Promise<Metadata> {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) return { title: 'برند پیدا نشد' };

  const brand = findStoreBrand(decoded);
  const basePath = brand ? `/brand/${brand.id}` : `/brand/${encodeURIComponent(decoded.toLowerCase())}`;
  const { index, canonical, page } = resolveCatalogIndexation(rawQuery, basePath);
  const pageSuffix = page > 1 ? ` — صفحه ${toPersianDigits(page)}` : '';
  const robots = {
    index,
    follow: true,
    googleBot: { index, follow: true, 'max-video-preview': -1 as const, 'max-image-preview': 'large' as const, 'max-snippet': -1 as const },
  };

  if (!brand) {
    const { data } = await getProducts({ brands: [decoded], limit: 1 });
    if (!data.pagination?.total) return { title: 'برند پیدا نشد' };
    const description = clampMetaDescription(
      `خرید محصولات ${decoded} اورجینال از تکنو خان با تضمین اصالت، قیمت روز و ارسال سریع.`,
      122
    );
    return {
      title: clampMetaTitle(`خرید محصولات ${decoded}${pageSuffix} | قیمت روز`, 46),
      description,
      alternates: { canonical },
      robots,
      openGraph: { title: `خرید محصولات ${decoded} | تکنو خان`, description, url: canonical },
    };
  }
  const description = clampMetaDescription(
    `لیست قیمت روز و خرید محصولات ${brand.nameFa} (${brand.name}) اورجینال با تضمین سلامت از تکنو خان.`,
    122
  );
  const title = clampMetaTitle(`خرید محصولات ${brand.nameFa} (${brand.name})${pageSuffix}`, 46);
  return {
    title,
    description,
    keywords: [`خرید ${brand.nameFa}`, `محصولات ${brand.name}`, `نمایندگی ${brand.nameFa}`, 'تکنو خان'],
    alternates: { canonical },
    robots,
    openGraph: {
      title: `خرید محصولات ${brand.nameFa} | تکنو خان`,
      description,
      url: canonical,
      images: brand.logo
        ? [{ url: brand.logo, width: 600, height: 360, alt: `لوگوی برند ${brand.nameFa} (${brand.name})` }]
        : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `خرید محصولات ${brand.nameFa}`,
      description,
      images: brand.logo ? [brand.logo] : undefined,
    },
  };
}

/** Dedicated brand page: the full shop engine locked onto one brand + category/peer-brand links + visible FAQ schema. */
export default async function BrandPage({ params, searchParams }: BrandPageProps) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) notFound();
  const brand = findStoreBrand(decoded);

  if (brand && decoded !== brand.id) {
    permanentRedirect(`/brand/${brand.id}`);
  }

  const parsedQuery = parseShopQuery(rawQuery);
  const isCanonicalUnfiltered = shopQueryToSearchParams(parsedQuery) === '';
  const brandName = brand?.name ?? decoded;
  const canonicalBrandId = brand?.id ?? decoded.toLowerCase();
  const { canonical } = resolveCatalogIndexation(rawQuery, `/brand/${encodeURIComponent(canonicalBrandId)}`);
  const query = { ...parsedQuery, brands: [brandName] };
  const [products, categories, brands, relatedArticles] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
    getRelatedArticlesForTopic([brand?.name, brand?.nameFa, decoded], 3),
  ]);

  if (!brand && !products.data.pagination?.total) notFound();

  const displayName = brand?.nameFa ?? brandName;
  const brandDescription = brand
    ? `همه‌ی محصولات اورجینال ${brand.nameFa} (${brand.name}) با ضمانت اصالت کالا و مشخصات فنی شفاف.`
    : `لیست محصولات اورجینال برند ${displayName} در فروشگاه تکنو خان.`;
  const activeCategories = extractActiveCategoriesFromProducts(products.data.items, 8);
  const peerBrands = getPeerBrands(canonicalBrandId, 8);
  const totalCount = products.data.pagination?.total ?? products.data.items.length;
  const faqItems = isCanonicalUnfiltered
    ? buildBrandFaqItems(
        { id: canonicalBrandId, name: brandName, nameFa: displayName, country: brand?.country },
        activeCategories.map((c) => c.category.name),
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
        lockedBrand={{
          id: canonicalBrandId,
          name: `محصولات ${displayName}`,
          nameFa: displayName,
          logo: brand?.logo,
          description: brandDescription,
        }}
      />

      {/* Multi-Hub Internal Linking: Brand's Active Categories + Peer Brands */}
      <section aria-labelledby="brand-seo-hubs" className="container-custom pb-8">
        <div className="grid gap-5 lg:grid-cols-2">
          {activeCategories.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="brand-seo-hubs" className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Layers className="size-4 text-secondary" aria-hidden="true" />
                  دسته‌بندی‌های محصولات {displayName}
                </h2>
                <Link href="/categories" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  همه دسته‌ها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeCategories.map(({ category, count }) => (
                  <Link
                    key={category.slug}
                    href={`/category/${category.slug}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>{category.name}</span>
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

          {peerBrands.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Award className="size-4 text-secondary" aria-hidden="true" />
                  سایر برندهای منتخب گجت و لوازم جانبی
                </h2>
                <Link href="/brands" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  فهرست همه برندها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {peerBrands.map((peer) => (
                  <Link
                    key={peer.id}
                    href={`/brand/${peer.id}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>{peer.nameFa}</span>
                    <span className="text-[11px] text-muted-foreground" dir="ltr">
                      ({peer.name})
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {relatedArticles.length > 0 && (
        <section aria-labelledby="brand-related-guides" className="container-custom pb-8">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="brand-related-guides" className="text-xl font-black text-foreground">
                راهنماهای خرید مرتبط با محصولات {displayName}
              </h2>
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
        <section aria-labelledby="brand-faq-heading" className="container-custom pb-12">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <h2 id="brand-faq-heading" className="inline-flex items-center gap-2 text-lg font-black text-foreground">
              <HelpCircle className="size-5 text-secondary" aria-hidden="true" />
              سوالات متداول خرید محصولات {displayName}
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

      <JsonLd
        data={brandPageJsonLd(
          {
            id: canonicalBrandId,
            name: brandName,
            nameFa: displayName,
            logo: brand?.logo,
            description: brandDescription,
          },
          products.data.items,
          faqItems,
          canonical
        )}
      />
    </>
  );
}
