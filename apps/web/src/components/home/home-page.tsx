import Image from 'next/image';
import Link from 'next/link';
import { Award, RefreshCw, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import {
  BRANDS,
  STORE_CATEGORIES,
  findStoreBrand,
  toPersianDigits,
  type Article,
  type Product,
  type StoreBrandInfo,
  type StoreCategoryInfo,
} from '@technokhan/shared';
import { HeroShowcase } from './hero-showcase';
import { HomeProductTabs } from './home-product-tabs';
import { BentoCategories } from './bento-categories';
import { FlashDeals } from './flash-deals';
import { GadgetFinder } from './gadget-finder';
import { HomeConversionCta } from './home-conversion-cta';
import { HomeRecentlyViewed } from './home-recently-viewed';
import { SectionHeader } from '@/components/storefront/section-header';
import { ArticleCard } from '@/components/blog/article-card';
import { Reveal, SpecTicker, SpotlightSurface } from '@/components/creative';

const MARQUEE_SPECS = [
  'شارژرهای فست‌شارژ GaN و PD',
  'تضمین اصالت و بررسی سریال',
  'بروزرسانی روزانه قیمت از انبار',
  'ارسال سریع تهران و سراسر ایران',
  '۷ روز فرصت بررسی فنی و بازگشت',
  'ارسال رایگان سفارش‌های بالای ۳ میلیون',
  'پشتیبانی هوشمند انتخاب گجت سازگار',
  'کابل‌های پرقدرت Type-C و Lightning',
];

export interface HomePageProps {
  products: Product[];
  inStockProducts?: Product[];
  inStockTotal?: number;
  newestProducts?: Product[];
  articles: Article[];
  brands?: StoreBrandInfo[];
  categories?: StoreCategoryInfo[];
}

/** Complete TechnoKhan landing page composed from reusable storefront sections. */
export function HomePage({
  products,
  inStockProducts,
  inStockTotal,
  newestProducts,
  articles,
  brands,
  categories,
}: HomePageProps) {
  const featuredBrands: StoreBrandInfo[] = (
    brands && brands.length > 0
      ? brands
      : BRANDS.map((b) => ({ ...b, productCount: 0 }))
  ).slice(0, 14);

  const spotlightSource =
    inStockProducts && inStockProducts.length > 0 ? inStockProducts : products;
  const hasSpotlight = spotlightSource.some((p) => p.stock > 0);

  return (
    <>
      <HeroShowcase />

      {/* Kinetic technical marquee ribbon */}
      <SpecTicker items={MARQUEE_SPECS} />

      {/* Storefront trust & live-inventory value strip */}
      <div className="border-b border-border/80 bg-card/60 backdrop-blur-sm">
        <div className="container-custom grid grid-cols-2 gap-2.5 py-5 sm:gap-3.5 lg:grid-cols-4">
          <SpotlightSurface className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-background/85 px-3.5 py-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-luxury">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary ring-1 ring-secondary/20 transition-transform duration-300 group-hover:scale-105">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="relative z-10 min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">ضمانت اصالت و سلامت</span>
              <span className="block truncate text-[11px] text-muted-foreground">بررسی فنی پیش از ارسال</span>
            </div>
          </SpotlightSurface>
          <SpotlightSurface className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-background/85 px-3.5 py-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-luxury">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary ring-1 ring-secondary/20 transition-transform duration-300 group-hover:scale-105">
              <Truck className="size-5" aria-hidden="true" />
            </span>
            <div className="relative z-10 min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">ارسال سریع سراسری</span>
              <span className="block truncate text-[11px] text-muted-foreground">بسته‌بندی ایمن با رهگیری</span>
            </div>
          </SpotlightSurface>
          <SpotlightSurface className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-background/85 px-3.5 py-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-luxury">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary ring-1 ring-secondary/20 transition-transform duration-300 group-hover:scale-105">
              <RotateCcw className="size-5" aria-hidden="true" />
            </span>
            <div className="relative z-10 min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">۷ روز فرصت بازگشت</span>
              <span className="block truncate text-[11px] text-muted-foreground">تضمین آرامش خرید آنلاین</span>
            </div>
          </SpotlightSurface>
          <SpotlightSurface className="group flex items-center gap-3 rounded-2xl border border-border/80 bg-background/85 px-3.5 py-3.5 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-secondary/50 hover:shadow-luxury">
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary ring-1 ring-secondary/20 transition-transform duration-300 group-hover:scale-105">
              <RefreshCw className="size-5 transition-transform duration-500 group-hover:rotate-180" aria-hidden="true" />
              <span aria-hidden="true" className="absolute -end-0.5 -top-0.5 size-2.5 rounded-full bg-success ring-2 ring-background" />
            </span>
            <div className="relative z-10 min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">بروزرسانی روزانه قیمت</span>
              <span className="block truncate text-[11px] text-muted-foreground">همگام با موجودی انبار</span>
            </div>
          </SpotlightSurface>
        </div>
      </div>

      <section className="deferred-section container-custom py-10">
        <Reveal>
          <SectionHeader
            title="دنیای گجت، دسته‌بندی‌شده برای انتخاب سریع"
            description="از شارژر فست‌شارژ و کابل تا ایرپاد و هولدر خودرو؛ هر دسته با تعداد کالای زنده و مشخصات فنی شفاف."
            href="/categories"
          />
        </Reveal>
        <BentoCategories liveCategories={categories} />
      </section>

      {hasSpotlight && (
        <section className="deferred-section container-custom py-8">
          <FlashDeals products={spotlightSource} />
        </section>
      )}

      <section className="deferred-section container-custom py-10">
        <SectionHeader
          title="ویترین زنده فروشگاه تکنو خان"
          description="کالاهای آماده ارسال فوری، پرفروش‌ترین‌ها و جدیدترین محصولات؛ بدون رفرش صفحه جابه‌جا شوید."
          href="/shop"
        />
        <HomeProductTabs
          products={products}
          inStockProducts={inStockProducts}
          newestProducts={newestProducts}
        />
      </section>

      <section className="deferred-section container-custom py-10">
        <SectionHeader
          title="برندهای اورجینال، انتخاب بدون حدس"
          description="محصولات برندهای معتبر دیجیتال با منشأ مشخص، بررسی فنی و تجهیزات سازگار."
          href="/brands"
          linkLabel="همه برندها"
        />
        <div className="hide-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden px-4 pb-2 pt-1.5 touch-pan-x overscroll-x-contain sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 md:grid-cols-4 lg:grid-cols-7">
          {featuredBrands.map((brand) => {
            const known = findStoreBrand(brand.id) ?? findStoreBrand(brand.name);
            const canonicalId = known?.id ?? brand.id;
            const logo = brand.logo ?? known?.logo;
            return (
              <Link
                key={brand.id}
                href={`/brand/${encodeURIComponent(canonicalId)}`}
                className="group relative flex w-36 shrink-0 snap-start flex-col items-center justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-3 text-center transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:border-secondary/65 hover:shadow-luxury sm:w-auto"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px] bg-gradient-to-l from-transparent via-secondary/75 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2.5 ring-1 ring-black/5 transition-shadow duration-300 group-hover:shadow-sm">
                  {logo ? (
                    <Image
                      src={logo}
                      alt={`لوگوی برند ${brand.nameFa} (${brand.name})`}
                      width={240}
                      height={144}
                      sizes="(min-width: 1024px) 150px, 144px"
                      className="max-h-14 w-auto object-contain transition-transform duration-300 group-hover:scale-110"
                    />
                  ) : (
                    <span className="text-lg font-black text-neutral-900" dir="ltr">
                      {brand.name}
                    </span>
                  )}
                </span>
                <span className="mt-2.5 block text-xs font-bold text-foreground transition-colors group-hover:text-secondary">
                  {brand.nameFa}
                </span>
                {brand.productCount > 0 && (
                  <span className="mt-1 rounded-full bg-muted/70 px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground tabular-nums transition-colors group-hover:bg-secondary/15 group-hover:text-secondary">
                    {toPersianDigits(brand.productCount)} کالا
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="deferred-section container-custom py-10">
        <GadgetFinder products={spotlightSource} />
      </section>

      <HomeRecentlyViewed />

      <HomeConversionCta inStockCount={inStockTotal ?? inStockProducts?.length} />

      <section className="deferred-section container-custom py-10">
        <SectionHeader
          title="مجله تکنو خان"
          description="راهنماهای تخصصی و کاربردی برای انتخاب دقیق‌تر شارژر، کابل، ایرپاد و لوازم جانبی."
          href="/blog"
          linkLabel="همه مقالات"
        />
        <div className="grid gap-5 md:grid-cols-3">
          {articles.slice(0, 3).map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      </section>

      <section aria-labelledby="home-seo-clusters" className="deferred-section container-custom pb-16 pt-4">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="home-seo-clusters" className="flex items-center gap-2 text-base font-black text-foreground sm:text-lg">
                <Award className="size-5 text-secondary" aria-hidden="true" />
                دسترسی سریع به همه دسته‌بندی‌های گجت و لوازم جانبی اورجینال
              </h2>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">
                مقایسه قیمت روز، مشخصات فنی و تضمین اصالت در ۲۰ گروه کالایی تخصصی تکنو خان:
              </p>
            </div>
            <Link href="/shop?inStock=true" className="text-xs font-bold text-secondary hover:underline">
              فیلتر کالاهای موجود ←
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {STORE_CATEGORIES.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                className="inline-flex min-h-9 items-center rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
              >
                خرید {category.name}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
