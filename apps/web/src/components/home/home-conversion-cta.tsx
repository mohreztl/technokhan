'use client';

import Link from 'next/link';
import { ArrowLeft, Flame, Headphones, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { SHIPPING, toPersianDigits } from '@technokhan/shared';
import { useUIStore } from '@/lib/store/ui-store';
import { Button } from '@/components/ui/button';

/** High-converting obsidian & volt callout banner that turns hesitant visitors into buyers or support leads. */
export function HomeConversionCta({ inStockCount }: { inStockCount?: number }) {
  const setSupportOpen = useUIStore((state) => state.setSupportOpen);
  const freeThresholdMillion = Math.round(SHIPPING.freeThreshold / 1_000_000);

  return (
    <section aria-labelledby="home-conversion-heading" className="deferred-section container-custom py-8">
      <div className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#0f1314] p-6 text-[#f3f5ee] shadow-luxury sm:p-10">
        {/* Ambient volt radial spotlight + subtle precision grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 start-1/4 size-80 rounded-full bg-[#c8f45a]/16 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 end-10 size-72 rounded-full bg-[#c8f45a]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        <div className="relative grid gap-7 lg:grid-cols-[1.2fr_auto] lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#c8f45a]/35 bg-[#c8f45a]/10 px-3 py-1 text-xs font-bold text-[#c8f45a]">
              <Flame className="size-3.5" aria-hidden="true" />
              {inStockCount && inStockCount > 0
                ? `${toPersianDigits(inStockCount)}+ مدل آماده ارسال فوری از انبار واقعی`
                : 'ارسال فوری از انبار واقعی تکنو خان'}
            </span>
            <h2
              id="home-conversion-heading"
              className="mt-3 text-balance text-2xl font-black leading-tight sm:text-3xl"
            >
              مطمئن نیستید کدام شارژر، کابل یا ایرپاد دقیقاً با گوشی شما سازگار است؟
            </h2>
            <p className="mt-3 text-sm leading-7 text-white/80 sm:text-base">
              مدل گوشی و بودجه‌تان را به پشتیبانی هوشمند تکنو خان بگویید تا ظرف چند ثانیه بهترین مدل‌های موجود و اورجینال را پیشنهاد دهد — یا مستقیم کالاهای آماده ارسال امروز را ببینید.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-[#c8f45a]" aria-hidden="true" />
                تضمین اصالت و سلامت
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="size-4 text-[#c8f45a]" aria-hidden="true" />
                ارسال رایگان بالای {toPersianDigits(freeThresholdMillion)} میلیون تومان
              </span>
              <span className="inline-flex items-center gap-1.5">
                <PackageCheck className="size-4 text-[#c8f45a]" aria-hidden="true" />
                ۷ روز فرصت بازگشت
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            <Button
              asChild
              size="lg"
              className="min-h-12 bg-[#c8f45a] px-6 font-black text-[#090b0c] shadow-[0_14px_34px_-10px_rgba(200,244,90,0.55)] hover:bg-[#d7fb7b]"
            >
              <Link href="/shop?inStock=true">
                خرید کالاهای آماده ارسال
                <ArrowLeft className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              type="button"
              size="lg"
              variant="glass"
              onClick={() => setSupportOpen(true)}
              className="min-h-12 border-white/25 bg-white/10 px-6 font-bold text-white hover:bg-white/15"
            >
              <Headphones className="size-4 text-[#c8f45a]" aria-hidden="true" />
              مشاوره رایگان قبل از خرید
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
