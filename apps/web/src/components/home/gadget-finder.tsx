'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Car, CheckCircle2, Headphones, Laptop, Smartphone, WandSparkles, Zap } from 'lucide-react';
import { categoryForRawName, effectivePrice, normalizeSearchText, type Product } from '@technokhan/shared';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const DEVICE_PROFILES = [
  {
    id: 'iphone-usbc',
    label: 'آیفون ۱۵ و ۱۶',
    sublabel: 'USB-C / PD 20W+',
    specNote: 'سازگار با پروتکل USB-C PD 20W تا 35W، کابل تایپ‌سی و مگ‌سیف',
    icon: Smartphone,
    slugs: ['cables-chargers', 'phone-cables', 'powerbank', 'phone-cases', 'airpods'],
    boostKeywords: ['آیفون', 'iphone', 'تایپ سی', 'type-c', '20w', '۲۰ وات', 'مگ سیف', 'magsafe', 'pd'],
    fallbackHref: '/category/cables-chargers',
  },
  {
    id: 'iphone-lightning',
    label: 'آیفون ۱۱ تا ۱۴',
    sublabel: 'Lightning / MFi',
    specNote: 'کابل‌های لایتنینگ فست‌شارژ، آداپتور ۲۰ وات و پاوربانک‌های سازگار با آیفون',
    icon: Smartphone,
    slugs: ['phone-cables', 'cables-chargers', 'powerbank', 'phone-cases', 'airpods'],
    boostKeywords: ['لایتنینگ', 'lightning', 'آیفون', 'iphone', '۲۰ وات', '20w', 'مگ سیف'],
    fallbackHref: '/category/phone-cables',
  },
  {
    id: 'samsung-fast',
    label: 'سامسونگ',
    sublabel: 'Super Fast 25-45W',
    specNote: 'آداپتور ۲۵ و ۴۵ وات PPS/PD، کابل دوسر تایپ‌سی 5A و گلس و قاب سامسونگ',
    icon: Zap,
    slugs: ['cables-chargers', 'phone-cables', 'powerbank', 'screen-protector', 'phone-cases'],
    boostKeywords: ['سامسونگ', 'samsung', '45w', '۴۵ وات', '25w', '۲۵ وات', 'تایپ سی', 'type-c', 'ep-t'],
    fallbackHref: '/category/cables-chargers',
  },
  {
    id: 'car',
    label: 'خودرو و سفر',
    sublabel: 'فندکی / هولدر / AUX',
    specNote: 'شارژر فندکی دوپورت PD/QC، هولدر مگنتی و داشبوردی، کابل AUX و پاوربانک سفر',
    icon: Car,
    slugs: ['car-chargers', 'holders', 'aux-cables', 'powerbank', 'phone-cables'],
    boostKeywords: ['فندکی', 'خودرو', 'هولدر', 'aux', 'پاوربانک', 'مگنتی'],
    fallbackHref: '/category/car-chargers',
  },
  {
    id: 'audio',
    label: 'صدا و موسیقی',
    sublabel: 'ایرپاد / هندزفری',
    specNote: 'هندزفری بلوتوثی TWS، هدفون، اسپیکر پرتابل و کابل صوتی بدون نویز',
    icon: Headphones,
    slugs: ['airpods', 'headphones', 'speakers', 'aux-cables'],
    boostKeywords: ['ایرپاد', 'هندزفری', 'هدفون', 'اسپیکر', 'بلوتوث', 'anc'],
    fallbackHref: '/category/headphones',
  },
  {
    id: 'desk',
    label: 'لپ‌تاپ و گیمینگ',
    sublabel: 'هاب / HDMI / کیبورد',
    specNote: 'کیبورد و ماوس، دسته بازی، مبدل OTG و هاب، کابل HDMI 4K و چندراهی هوشمند',
    icon: Laptop,
    slugs: ['adapters-hubs', 'flash-memory', 'computer-accessories', 'gaming', 'multi-chargers', 'hdmi-cables', 'batteries'],
    boostKeywords: ['کیبورد', 'ماوس', 'گیمینگ', 'دسته', 'hdmi', 'هاب', 'otg', 'فلش', 'باتری'],
    fallbackHref: '/category/computer-accessories',
  },
] as const;

type DeviceId = (typeof DEVICE_PROFILES)[number]['id'];

/** Interactive Device & Port Compatibility Finder backed by live in-stock catalog products. */
export function GadgetFinder({ products }: { products: Product[] }) {
  const [device, setDevice] = React.useState<DeviceId>('samsung-fast');
  const [budget, setBudget] = React.useState(5_000_000);
  const selected = DEVICE_PROFILES.find((item) => item.id === device) ?? DEVICE_PROFILES[0];

  const recommendations = React.useMemo(() => {
    const slugSet = new Set<string>(selected.slugs);
    const normalizedBoosts = selected.boostKeywords.map((kw) => normalizeSearchText(kw));

    const scored = products
      .filter((product) => product.stock > 0 && effectivePrice(product) <= budget)
      .map((product) => {
        const tax = categoryForRawName(product.category);
        const inCategory = Boolean(tax && slugSet.has(tax.slug));
        const haystack = normalizeSearchText(
          `${product.name} ${product.nameEn} ${product.brand ?? ''} ${(product.tags ?? []).join(' ')}`
        );
        const kwHits = normalizedBoosts.reduce((acc, kw) => acc + (haystack.includes(kw) ? 1 : 0), 0);
        const score = (inCategory ? 10 : 0) + kwHits * 5;
        return { product, score };
      })
      .filter((entry) => entry.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          (b.product.salesCount ?? 0) - (a.product.salesCount ?? 0) ||
          b.product.stock - a.product.stock
      );

    return scored.slice(0, 3).map((entry) => entry.product);
  }, [budget, products, selected]);

  return (
    <div className="rounded-3xl border border-white/10 bg-[#111516] p-5 text-[#f3f5ee] shadow-luxury sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[340px_1fr] lg:items-start">
        <div>
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-[#c8f45a]/15 text-[#c8f45a]">
            <WandSparkles className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-black">یابنده هوشمند سازگاری دستگاه</h2>
          <p className="mt-2.5 text-sm leading-7 text-white/75">
            دستگاه و بودجه‌تان را انتخاب کنید تا لوازم جانبی اورجینال و{' '}
            <strong className="font-bold text-[#c8f45a]">کاملاً سازگار و موجود</strong>{' '}
            از انبار تکنو خان پیشنهاد شود.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2" role="group" aria-label="انتخاب دستگاه یا کاربری">
            {DEVICE_PROFILES.map(({ id, label, sublabel, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={device === id}
                onClick={() => setDevice(id)}
                className={cn(
                  'flex min-h-14 flex-col items-start justify-center rounded-xl border px-3 py-2 text-start transition-colors',
                  device === id
                    ? 'border-[#c8f45a] bg-[#c8f45a] text-[#111315]'
                    : 'border-white/15 bg-white/[0.03] text-white/85 hover:border-white/35 hover:bg-white/10'
                )}
              >
                <span className="flex items-center gap-1.5 text-xs font-black sm:text-[13px]">
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                <span
                  dir="ltr"
                  className={cn(
                    'mt-0.5 text-[10px] font-semibold',
                    device === id ? 'text-[#111315]/75' : 'text-white/55'
                  )}
                >
                  {sublabel}
                </span>
              </button>
            ))}
          </div>

          <p className="mt-4 flex items-start gap-2 rounded-xl border border-[#c8f45a]/25 bg-[#c8f45a]/[0.08] p-3 text-xs leading-6 text-[#e7f7b8]">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#c8f45a]" aria-hidden="true" />
            <span>{selected.specNote}</span>
          </p>

          <Select
            label={<span className="text-[#f3f5ee]">سقف بودجه</span>}
            value={String(budget)}
            onChange={(event) => setBudget(Number(event.target.value))}
            containerClassName="mt-4"
            className="border-white/20 bg-[#1b2123] text-[#f3f5ee] focus:border-[#c8f45a] [&>option]:bg-[#151a1b] [&>option]:text-[#f3f5ee]"
            options={[
              { value: '500000', label: 'تا ۵۰۰ هزار تومان' },
              { value: '1000000', label: 'تا ۱ میلیون تومان' },
              { value: '2000000', label: 'تا ۲ میلیون تومان' },
              { value: '5000000', label: 'تا ۵ میلیون تومان' },
              { value: '100000000', label: 'بودجه آزاد (همه قیمت‌ها)' },
            ]}
          />
          <Link
            href={`${selected.fallbackHref}?inStock=true`}
            className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-[#c8f45a] hover:underline"
          >
            مشاهده همه کالاهای سازگار در فروشگاه
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div>
          {recommendations.length > 0 ? (
            <ProductGrid
              products={recommendations}
              className="grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3"
            />
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 p-6 text-center">
              <p className="font-bold">در این سقف بودجه کالای موجودی یافت نشد</p>
              <p className="mt-2 text-sm text-white/70">
                سقف بودجه را افزایش دهید یا دستگاه دیگری انتخاب کنید.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => setBudget(100_000_000)}>
                  نمایش همه قیمت‌ها
                </Button>
                <Button asChild variant="outline" className="border-white/25 text-white hover:bg-white/10">
                  <Link href="/shop?inStock=true">همه کالاهای موجود</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
