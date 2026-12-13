import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { STORE_BRANDS, findStoreBrand } from '@technokhan/shared';
import { ShopClient } from '@/components/storefront/shop-client';
import {
  getProducts,
  getRelatedArticlesForTopic,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, breadcrumbJsonLd, productListJsonLd } from '@/lib/seo';

interface BrandPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export function generateStaticParams() {
  return STORE_BRANDS.map((brand) => ({ slug: brand.id }));
}

/** Brand-specific metadata with query-param noindex guard. */
export async function generateMetadata({ params, searchParams }: BrandPageProps): Promise<Metadata> {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const index = shopQueryToSearchParams(parseShopQuery(rawQuery)) === '';
  const robots = {
    index,
    follow: true,
    googleBot: { index, follow: true, 'max-video-preview': -1 as const, 'max-image-preview': 'large' as const, 'max-snippet': -1 as const },
  };

  const brand = findStoreBrand(slug);
  if (!brand) {
    const name = decodeURIComponent(slug);
    const { data } = await getProducts({ brands: [name], limit: 1 });
    if (!data.pagination?.total) return { title: 'برند پیدا نشد', robots: { index: false, follow: false } };
    const description = `خرید محصولات ${name} اورجینال از تکنو خان با ضمانت اصالت کالا و ارسال سریع.`;
    return {
      title: `خرید محصولات ${name} | قیمت و لیست کالاها`,
      description,
      alternates: { canonical: `/brand/${encodeURIComponent(name.toLowerCase())}` },
      robots,
      openGraph: { title: `خرید محصولات ${name} | تکنو خان`, description, url: `/brand/${encodeURIComponent(name.toLowerCase())}` },
    };
  }
  const description = `خرید محصولات ${brand.nameFa} (${brand.name}) اورجینال از تکنو خان؛ جدیدترین کالاهای ${brand.nameFa} با ضمانت اصالت، قیمت روز و فیلتر دسته‌بندی.`;
  return {
    title: `خرید محصولات ${brand.nameFa} (${brand.name})`,
    description,
    keywords: [`خرید ${brand.nameFa}`, `محصولات ${brand.name}`, `نمایندگی ${brand.nameFa}`, 'تکنو خان'],
    alternates: { canonical: `/brand/${brand.id}` },
    robots,
    openGraph: {
      title: `خرید محصولات ${brand.nameFa} | تکنو خان`,
      description,
      url: `/brand/${brand.id}`,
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

/** Dedicated brand page: the full shop engine locked onto one brand + editorial links. */
export default async function BrandPage({ params, searchParams }: BrandPageProps) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = decodeURIComponent(slug);
  const brand = findStoreBrand(decoded);

  if (brand && decoded !== brand.id) {
    permanentRedirect(`/brand/${brand.id}`);
  }

  const brandName = brand?.name ?? decoded;
  const query = { ...parseShopQuery(rawQuery), brands: [brandName] };
  const [products, categories, brands, relatedArticles] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
    getRelatedArticlesForTopic([brand?.name, brand?.nameFa, decoded], 3),
  ]);

  if (!brand && !products.data.pagination?.total) notFound();

  const displayName = brand?.nameFa ?? brandName;
  return (
    <>
      <ShopClient
        initialProducts={{ ...products.data, items: products.data.items.map(toCardProduct) }}
        categories={categories.map((c) => ({ id: c.slug, name: c.name }))}
        brands={brands}
        initialQuery={query}
        lockedBrand={{
          id: brand?.id ?? decoded,
          name: `محصولات ${displayName}`,
          nameFa: displayName,
          logo: brand?.logo,
          description: brand
            ? `همه‌ی محصولات اورجینال ${brand.nameFa} (${brand.name}) با ضمانت اصالت کالا و مشخصات فنی شفاف.`
            : undefined,
        }}
      />

      {relatedArticles.length > 0 && (
        <section aria-labelledby="brand-related-guides" className="container-custom pb-12">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="brand-related-guides" className="text-xl font-black text-foreground">
                راهنماهای خرید مرتبط با محصولات {displayName}
              </h2>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline"
              >
                مرور همه دسته‌بندی‌ها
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

      <JsonLd
        data={[
          productListJsonLd(
            products.data.items,
            `/brand/${brand?.id ?? encodeURIComponent(decoded)}`,
            `محصولات ${displayName}`
          ),
          breadcrumbJsonLd([
            { name: 'خانه', href: '/' },
            { name: 'برندها', href: '/brands' },
            { name: displayName, href: `/brand/${brand?.id ?? encodeURIComponent(decoded)}` },
          ]),
        ]}
      />
    </>
  );
}
