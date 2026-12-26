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
import { SectionHeader } from '@/components/storefront/section-header';
import { ArticleCard } from '@/components/blog/article-card';

export interface HomePageProps {
  products: Product[];
  inStockProducts?: Product[];
  newestProducts?: Product[];
  articles: Article[];
  brands?: StoreBrandInfo[];
  categories?: StoreCategoryInfo[];
}

/** Complete TechnoKhan landing page composed from reusable storefront sections. */
export function HomePage({
  products,
  inStockProducts,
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

      {/* Storefront trust & live-inventory value strip */}
      <div className="border-b border-border bg-card/85">
        <div className="container-custom grid grid-cols-2 gap-2.5 py-4 sm:gap-3 lg:grid-cols-4">
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">ضمانت اصالت و سلامت</span>
              <span className="block truncate text-[11px] text-muted-foreground">بررسی فنی پیش از ارسال</span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary">
              <Truck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">ارسال سریع سراسری</span>
              <span className="block truncate text-[11px] text-muted-foreground">بسته‌بندی ایمن با رهگیری</span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary">
              <RotateCcw className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">۷ روز فرصت بازگشت</span>
              <span className="block truncate text-[11px] text-muted-foreground">تضمین آرامش خرید آنلاین</span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background/70 px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/12 text-secondary">
              <RefreshCw className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <span className="block text-xs font-black text-foreground sm:text-sm">بروزرسانی روزانه قیمت</span>
              <span className="block truncate text-[11px] text-muted-foreground">همگام با موجودی انبار</span>
            </div>
          </div>
        </div>
      </div>

      <section className="deferred-section container-custom py-10">
        <SectionHeader
          title="دنیای گجت، دسته‌بندی‌شده برای انتخاب سریع"
          description="از شارژر فست‌شارژ و کابل تا ایرپاد و هولدر خودرو؛ هر دسته با تعداد کالای زنده و مشخصات فنی شفاف."
          href="/categories"
        />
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
                className="group flex w-36 shrink-0 snap-start flex-col items-center justify-between rounded-2xl border border-border bg-card p-3 text-center transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-secondary/60 hover:shadow-sm sm:w-auto"
              >
                <span className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2.5 ring-1 ring-black/5">
                  {logo ? (
                    <Image
                      src={logo}
                      alt={`لوگوی برند ${brand.nameFa} (${brand.name})`}
                      width={240}
                      height={144}
                      sizes="(min-width: 1024px) 150px, 144px"
                      className="max-h-14 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="text-lg font-black text-neutral-900" dir="ltr">
                      {brand.name}
                    </span>
                  )}
                </span>
                <span className="mt-2.5 block text-xs font-bold text-foreground group-hover:text-secondary">
                  {brand.nameFa}
                </span>
                {brand.productCount > 0 && (
                  <span className="mt-1 text-[11px] text-muted-foreground tabular-nums">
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

      <HomeConversionCta inStockCount={inStockProducts?.length} />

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
