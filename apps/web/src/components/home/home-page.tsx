import Image from 'next/image';
import Link from 'next/link';
import { Award, ShieldCheck, Truck } from 'lucide-react';
import {
  BRANDS,
  STORE_CATEGORIES,
  findStoreBrand,
  toPersianDigits,
  type Article,
  type Product,
  type StoreBrandInfo,
} from '@technokhan/shared';
import { HeroShowcase } from './hero-showcase';
import { HomeProductTabs } from './home-product-tabs';
import { BentoCategories } from './bento-categories';
import { FlashDeals } from './flash-deals';
import { GadgetFinder } from './gadget-finder';
import { SectionHeader } from '@/components/storefront/section-header';
import { ArticleCard } from '@/components/blog/article-card';

export interface HomePageProps {
  products: Product[];
  articles: Article[];
  brands?: StoreBrandInfo[];
}

/** Complete TechnoKhan landing page composed from reusable storefront sections. */
export function HomePage({ products, articles, brands }: HomePageProps) {
  const featuredBrands: StoreBrandInfo[] = (
    brands && brands.length > 0
      ? brands
      : BRANDS.map((b) => ({ ...b, productCount: 0 }))
  ).slice(0, 14);

  return (
    <>
      <HeroShowcase />
      <div className="border-b border-border bg-card/60">
        <div className="container-custom grid grid-cols-3 gap-2 py-2.5 text-center sm:gap-1 sm:py-3 sm:divide-x sm:divide-x-reverse sm:divide-border">
          <span className="flex min-h-11 flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-2 sm:text-sm"><ShieldCheck className="size-4 text-secondary" aria-hidden="true" /> <span>اورجینال و رسمی</span></span>
          <span className="flex min-h-11 flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-2 sm:text-sm"><Truck className="size-4 text-secondary" aria-hidden="true" /> <span>ارسال سریع</span></span>
          <span className="flex min-h-11 flex-col items-center justify-center gap-1 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-2 sm:text-sm"><Award className="size-4 text-secondary" aria-hidden="true" /> <span>ارزیابی تخصصی</span></span>
        </div>
      </div>
      <section className="deferred-section container-custom py-10"><SectionHeader title="دنیای گجت، دسته‌بندی‌شده برای انتخاب سریع" description="از شارژ و صدا تا میز کار؛ هر دسته با محصولات منتخب و مشخصات روشن." href="/categories" /><BentoCategories /></section>
      <section className="deferred-section container-custom py-10"><FlashDeals products={products} /></section>
      <section className="deferred-section container-custom py-10">
        <SectionHeader title="محصولاتی که انتخاب کاربران و سردبیرند" description="ویترین زنده فروشگاه؛ بدون رفرش صفحه بین فهرست‌ها جابه‌جا شوید." href="/shop" />
        <HomeProductTabs products={products} />
      </section>
      <section className="deferred-section container-custom py-10">
        <SectionHeader title="برندهای اورجینال، انتخاب بدون حدس" description="محصولات با منشأ مشخص، گارانتی قابل بررسی و تجهیزات سازگار." href="/brands" linkLabel="همه برندها" />
        <div className="hide-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 md:grid-cols-4 lg:grid-cols-7">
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
                    <span className="text-lg font-black text-neutral-900" dir="ltr">{brand.name}</span>
                  )}
                </span>
                <span className="mt-2.5 block text-xs font-bold text-foreground group-hover:text-secondary">{brand.nameFa}</span>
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
      <section className="deferred-section container-custom py-10"><GadgetFinder products={products} /></section>
      <section className="deferred-section container-custom py-10"><SectionHeader title="مجله تکنو خان" description="راهنماهای کوتاه و کاربردی برای خرید دقیق‌تر و استفاده بهتر از تجهیزات." href="/blog" linkLabel="همه مقالات" /><div className="grid gap-5 md:grid-cols-3">{articles.slice(0, 3).map((article) => <ArticleCard key={article.slug} article={article} />)}</div></section>
      <section aria-labelledby="home-seo-clusters" className="deferred-section container-custom pb-16 pt-4">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <h2 id="home-seo-clusters" className="text-base font-black text-foreground sm:text-lg">
            دسترسی سریع به همه دسته‌بندی‌های گجت و لوازم جانبی اورجینال
          </h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            مقایسه قیمت، مشخصات فنی و ضمانت اصالت در ۲۰ گروه کالایی تخصصی تکنو خان:
          </p>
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
