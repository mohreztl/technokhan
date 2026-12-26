import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, BadgeCheck, Globe2 } from 'lucide-react';
import { findStoreBrand, toPersianDigits } from '@technokhan/shared';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { getStoreBrands } from '@/lib/data/repository';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'برندهای معتبر لوازم جانبی و گجت اورجینال',
  description:
    'مشاهده و خرید محصولات برندهای معتبر سامسونگ، اپل، شیائومی، الدینیو، مک‌دودو، ارلدام، سلبریت و هیسکا با تضمین اصالت و قیمت روز.',
  alternates: { canonical: '/brands' },
  openGraph: {
    title: 'برندهای رسمی گجت و لوازم جانبی | تکنو خان',
    description: 'مرور و مقایسه محصولات برندهای برتر دیجیتال با ضمانت سلامت و اصالت کالا.',
    url: '/brands',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'برندهای رسمی | تکنو خان',
    description: 'محصولات برندهای معتبر دیجیتال با تضمین اصالت و قیمت روز.',
  },
};

export default async function BrandsPage() {
  const brands = await getStoreBrands();

  return (
    <div className="container-custom py-7 sm:py-10">
      <Breadcrumb items={[{ label: 'خانه', href: '/' }, { label: 'برندها' }]} />
      <header className="grid gap-5 border-b border-border py-8 sm:py-10 lg:grid-cols-[1fr_0.7fr] lg:items-end">
        <div>
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-secondary"><BadgeCheck className="size-4" aria-hidden="true" /> انتخاب بر اساس سازنده</span>
          <h1 className="mt-4 max-w-2xl text-balance text-4xl font-black leading-tight sm:text-5xl">از برندی که می‌شناسید شروع کنید.</h1>
        </div>
        <p className="max-w-xl text-sm leading-8 text-muted-foreground lg:justify-self-end">برند را انتخاب کنید تا همه محصولات موجود آن را در فروشگاه ببینید؛ با امکان فیلتر دسته‌بندی، قیمت و امتیاز.</p>
      </header>

      <section aria-labelledby="brand-list-title" className="py-8 sm:py-10">
        <h2 id="brand-list-title" className="sr-only">همه برندها</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {brands.map((brand) => {
            const known = findStoreBrand(brand.id) ?? findStoreBrand(brand.name);
            const canonicalId = known?.id ?? brand.id;
            const logo = brand.logo ?? known?.logo;
            const country = brand.country || known?.country || '—';
            const nameFa = known?.nameFa ?? brand.nameFa;

            return (
              <Link
                key={brand.id}
                href={`/brand/${encodeURIComponent(canonicalId)}`}
                className="group flex flex-col justify-between rounded-3xl border border-border bg-card p-5 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:border-secondary/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Globe2 className="size-3.5" aria-hidden="true" /> {country}
                  </span>
                  <ArrowLeft className="size-4 text-secondary transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                </div>

                <div className="my-4 flex h-32 w-full items-center justify-center overflow-hidden rounded-2xl bg-white p-4 shadow-xs ring-1 ring-black/5">
                  {logo ? (
                    <Image
                      src={logo}
                      alt={`لوگوی رسمی برند ${nameFa} (${brand.name})`}
                      width={300}
                      height={180}
                      sizes="(min-width: 1280px) 260px, (min-width: 640px) 280px, 90vw"
                      className="max-h-20 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="text-3xl font-black tracking-tight text-neutral-900" dir="ltr">
                      {brand.name}
                    </span>
                  )}
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <span className="block text-base font-black text-foreground group-hover:text-secondary">
                      {nameFa}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-muted-foreground" dir="ltr">
                      {known?.name ?? brand.name}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-semibold tabular-nums">
                    {toPersianDigits(brand.productCount)} محصول
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-muted p-5 sm:flex-row sm:items-center">
        <div><h2 className="font-black">هنوز برند مشخصی در ذهن ندارید؟</h2><p className="mt-1 text-sm text-muted-foreground">از نوع گجت شروع کنید و سپس برندها را مقایسه کنید.</p></div>
        <Link href="/categories" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-foreground px-5 text-sm font-bold text-background">مشاهده دسته‌بندی‌ها <ArrowLeft className="size-4" aria-hidden="true" /></Link>
      </div>
      <section aria-labelledby="brands-buying-guide" className="mt-8 rounded-3xl border border-border bg-card p-6 sm:p-8">
        <h2 id="brands-buying-guide" className="text-lg font-black text-foreground">
          راهنمای انتخاب برند مناسب در خرید لوازم جانبی موبایل و گجت
        </h2>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          انتخاب برند معتبر در خرید شارژر فست‌شارژ، کابل انتقال دیتا، پاوربانک و تجهیزات صوتی مستقیماً بر سلامت باتری گوشی و طول عمر قطعه اثر می‌گذارد. در فروشگاه تکنو خان برندها بر اساس کیفیت ساخت، پایداری مدارهای محافظتی و ارزش خرید دسته‌بندی شده‌اند تا برای هر سطح بودجه‌ای انتخاب مطمئن در دسترس باشد: از برندهای اصلی سازنده گوشی مانند سامسونگ، اپل و شیائومی تا برندهای تخصصی لوازم جانبی نظیر الدینیو (LDNIO)، مک‌دودو (Mcdodo)، ارلدام (Earldom)، هیسکا (Hiska)، سلبریت (Celebrat)، اولتراسور (UltraSur)، پرووان (ProOne)، سن‌دیسک و فیلیپس.
        </p>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          با کلیک روی صفحه هر برند می‌توانید تمامی کالاهای موجود آن سازنده را بر اساس دسته‌بندی، قیمت روز و مشخصات فنی فیلتر کرده و مدل‌های مشابه را در جدول مقایسه تکنو خان در کنار یکدیگر ارزیابی کنید.
        </p>
      </section>
      <JsonLd data={breadcrumbJsonLd([{ name: 'خانه', href: '/' }, { name: 'برندها', href: '/brands' }])} />
    </div>
  );
}
