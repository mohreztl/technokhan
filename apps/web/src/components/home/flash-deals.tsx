'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Clock3, Flame } from 'lucide-react';
import { toPersianDigits, type Product } from '@technokhan/shared';
import { getCountdown } from '@/lib/countdown';
import { ProductCard } from '@/components/storefront/product-card';

function getNextMidnightIso(nowMs: number): string {
  const next = new Date(nowMs);
  next.setHours(24, 0, 0, 0);
  return next.toISOString();
}

/**
 * Scroll-snap spotlight rail: shows active flash deals with a live countdown when discounts exist,
 * or automatically promotes live in-stock fast-dispatch bestsellers so the homepage never has an empty gap.
 */
export function FlashDeals({ products }: { products: Product[] }) {
  const deals = React.useMemo(
    () =>
      products
        .filter((product) => product.discountPrice && product.discountPrice < product.price && product.stock > 0)
        .sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0))
        .slice(0, 6),
    [products]
  );

  const readyToShip = React.useMemo(
    () =>
      products
        .filter((product) => product.stock > 0)
        .sort((a, b) => (b.salesCount ?? 0) - (a.salesCount ?? 0) || b.stock - a.stock)
        .slice(0, 6),
    [products]
  );

  const isDealMode = deals.length > 0;
  const spotlight = isDealMode ? deals : readyToShip;

  const [now, setNow] = React.useState(0);
  React.useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    if (!isDealMode) return;
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [isDealMode]);

  if (spotlight.length === 0) return null;

  const explicitTarget = deals.find((product) => product.dealEndsAt && Date.parse(product.dealEndsAt) > now)?.dealEndsAt;
  const target = explicitTarget ?? (now > 0 ? getNextMidnightIso(now) : '2099-01-01T00:00:00.000Z');
  const countdown = getCountdown(target, now);
  const units = [
    { label: 'روز', value: countdown.days },
    { label: 'ساعت', value: countdown.hours },
    { label: 'دقیقه', value: countdown.minutes },
    { label: 'ثانیه', value: countdown.seconds },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={
              isDealMode
                ? 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground'
                : 'flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary'
            }
          >
            {isDealMode ? (
              <Clock3 className="size-5" aria-hidden="true" />
            ) : (
              <Flame className="size-5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-black sm:text-lg">
              {isDealMode ? 'پیشنهادهای شگفت‌انگیز تکنو' : 'موجود و آماده ارسال فوری'}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isDealMode
                ? 'قیمت‌های محدود با موجودی واقعی و تضمین اصالت'
                : 'کالاهای پرفروش با قیمت روز و موجودی لحظه‌ای همگام با انبار'}
            </p>
          </div>
        </div>

        {isDealMode ? (
          <div className="flex min-w-0 flex-wrap gap-2" aria-label="زمان باقی‌مانده پیشنهادها">
            {units.map((unit) => (
              <div key={unit.label} className="min-w-14 rounded-xl bg-muted px-2 py-1.5 text-center">
                <span className="block text-lg font-black tabular-nums">
                  {now === 0 ? '—' : toPersianDigits(String(unit.value).padStart(2, '0'))}
                </span>
                <span className="block text-[10px] text-muted-foreground">{unit.label}</span>
              </div>
            ))}
          </div>
        ) : (
          <Link
            href="/shop?inStock=true"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-secondary/40 bg-secondary/10 px-4 text-xs font-bold text-foreground transition-colors hover:border-secondary hover:bg-secondary hover:text-secondary-foreground"
          >
            همه کالاهای موجود
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="hide-scrollbar -mx-4 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden px-4 pb-4 pt-2 touch-pan-x overscroll-x-contain sm:mx-0 sm:px-0">
        {spotlight.map((product) => {
          const pct = Math.max(12, Math.min(100, Math.round((Math.min(product.stock, 100) / 100) * 100)));
          return (
            <div key={product.id} className="flex w-[82vw] shrink-0 snap-start flex-col sm:w-[45%] lg:w-[31%] xl:w-[24%]">
              <ProductCard product={product} className="h-auto flex-1" />
              <div className="mt-2 shrink-0 rounded-xl border border-border bg-card p-3">
                <div className="mb-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>{product.stock <= 10 ? 'موجودی محدود در انبار' : 'موجودی آماده ارسال'}</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {toPersianDigits(product.stock)} عدد
                  </span>
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label={`موجودی ${product.name}`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={
                      product.stock <= 10
                        ? 'h-full rounded-full bg-accent'
                        : 'h-full rounded-full bg-secondary'
                    }
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
