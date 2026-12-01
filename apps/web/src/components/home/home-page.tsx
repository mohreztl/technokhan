import Link from 'next/link';
import { Award, ShieldCheck, Truck } from 'lucide-react';
import { BRANDS, type Article, type Product } from '@technokhan/shared';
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
}

/** Complete TechnoKhan landing page composed from reusable storefront sections. */
export function HomePage({ products, articles }: HomePageProps) {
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
        <SectionHeader title="برندهای اورجینال، انتخاب بدون حدس" description="محصولات با منشأ مشخص، گارانتی قابل بررسی و تجهیزات سازگار." href="/brands" />
        <div className="hide-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-7">
          {BRANDS.map((brand) => <Link key={brand.id} href={`/shop?brands=${brand.name}`} className="flex min-h-24 w-32 shrink-0 snap-start flex-col items-center justify-center rounded-2xl border border-border bg-card p-4 text-center transition-colors hover:border-secondary/60 sm:min-h-28 sm:w-auto"><span className="text-lg font-black" dir="ltr">{brand.name}</span><span className="mt-1 text-xs text-muted-foreground">{brand.nameFa}</span></Link>)}
        </div>
      </section>
      <section className="deferred-section container-custom py-10"><GadgetFinder products={products} /></section>
      <section className="deferred-section container-custom py-10 pb-16"><SectionHeader title="مجله تکنو خان" description="راهنماهای کوتاه و کاربردی برای خرید دقیق‌تر و استفاده بهتر از تجهیزات." href="/blog" linkLabel="همه مقالات" /><div className="grid gap-5 md:grid-cols-3">{articles.slice(0, 3).map((article) => <ArticleCard key={article.slug} article={article} />)}</div></section>
    </>
  );
}
