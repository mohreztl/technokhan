'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Car, Headphones, Laptop, Smartphone, WandSparkles } from 'lucide-react';
import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const DEVICES = [
  {
    id: 'phone',
    label: 'موبایل و شارژ',
    icon: Smartphone,
    slugs: ['cables-chargers', 'phone-cables', 'powerbank', 'phone-cases', 'screen-protector', 'gadgets'],
    fallbackHref: '/category/cables-chargers',
  },
  {
    id: 'car',
    label: 'خودرو و سفر',
    icon: Car,
    slugs: ['car-chargers', 'holders', 'aux-cables', 'powerbank', 'phone-cables'],
    fallbackHref: '/category/car-chargers',
  },
  {
    id: 'audio',
    label: 'صدا و موسیقی',
    icon: Headphones,
    slugs: ['airpods', 'headphones', 'speakers', 'aux-cables'],
    fallbackHref: '/category/headphones',
  },
  {
    id: 'desk',
    label: 'لپ‌تاپ و میز کار',
    icon: Laptop,
    slugs: ['adapters-hubs', 'flash-memory', 'computer-accessories', 'gaming', 'multi-chargers', 'hdmi-cables', 'batteries'],
    fallbackHref: '/category/adapters-hubs',
  },
] as const;

type DeviceId = (typeof DEVICES)[number]['id'];

/** Interactive budget-and-device recommender backed by live canonical taxonomy slugs and in-stock products. */
export function GadgetFinder({ products }: { products: Product[] }) {
  const [device, setDevice] = React.useState<DeviceId>('phone');
  const [budget, setBudget] = React.useState(5_000_000);
  const selected = DEVICES.find((item) => item.id === device) ?? DEVICES[0];

  const recommendations = React.useMemo(() => {
    const slugSet = new Set<string>(selected.slugs);
    return products
      .filter((product) => {
        if (product.stock <= 0) return false;
        const price = effectivePrice(product);
        if (price > budget) return false;
        const tax = categoryForRawName(product.category);
        return Boolean(tax && slugSet.has(tax.slug));
      })
      .sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0) || b.stock - a.stock)
      .slice(0, 3);
  }, [budget, products, selected.slugs]);

  return (
    <div className="rounded-3xl border border-white/10 bg-[#111516] p-5 text-[#f3f5ee] shadow-luxury sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[320px_1fr] lg:items-start">
        <div>
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-[#c8f45a]/15 text-[#c8f45a]">
            <WandSparkles className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-black">راهنمای هوشمند انتخاب گجت</h2>
          <p className="mt-3 text-sm leading-7 text-white/75">
            کاربری و سقف بودجه‌تان را مشخص کنید تا بهترین گزینه‌های موجود و آماده ارسال از انبار واقعی تکنو خان پیشنهاد شود.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2" role="group" aria-label="نوع کاربری یا دستگاه">
            {DEVICES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={device === id}
                onClick={() => setDevice(id)}
                className={cn(
                  'flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors sm:text-sm',
                  device === id
                    ? 'border-[#c8f45a] bg-[#c8f45a] text-[#111315]'
                    : 'border-white/15 text-white/85 hover:border-white/35 hover:bg-white/10'
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <Select
            label={<span className="text-[#f3f5ee]">سقف بودجه</span>}
            value={String(budget)}
            onChange={(event) => setBudget(Number(event.target.value))}
            containerClassName="mt-5"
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
            مشاهده همه کالاهای مرتبط در فروشگاه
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
                سقف بودجه را افزایش دهید یا کاربری دیگری انتخاب کنید.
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
