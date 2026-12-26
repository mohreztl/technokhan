'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Clock3, Flame } from 'lucide-react';
import { toPersianDigits, type Product } from '@technokhan/shared';
import { getCountdown } from '@/lib/countdown';
import { ProductCard } from '@/components/storefront/product-card';
import { SpotlightSurface } from '@/components/creative';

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
  const railRef = React.useRef<HTMLDivElement>(null);

  const scrollRail = (dir: 1 | -1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: dir * Math.max(280, rail.clientWidth * 0.72), behavior: 'smooth' });
  };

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
      <SpotlightSurface className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border/80 bg-card p-4 shadow-xs sm:p-5">
        <div className="relative z-10 flex min-w-0 items-center gap-3.5">
          <span
            className={
              isDealMode
                ? 'relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-glow-accent'
                : 'relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary/15 text-secondary ring-1 ring-secondary/30'
            }
          >
            <span
              aria-hidden="true"
              className="animate-orbital-pulse pointer-events-none absolute -inset-1 rounded-2xl bg-current opacity-20 blur-md"
            />
            {isDealMode ? (
              <Clock3 className="relative size-5" aria-hidden="true" />
            ) : (
              <Flame className="relative size-5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black sm:text-xl">
                {isDealMode ? 'پیشنهادهای شگفت‌انگیز تکنو' : 'موجود و آماده ارسال فوری'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/12 px-2 py-0.5 text-[10px] font-black text-secondary">
                <span className="size-1.5 rounded-full bg-secondary" aria-hidden="true" />
                زنده
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isDealMode
                ? 'قیمت‌های محدود با موجودی واقعی و تضمین اصالت'
                : 'کالاهای پرفروش با قیمت روز و موجودی لحظه‌ای همگام با انبار'}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          {isDealMode ? (
            <div className="flex min-w-0 flex-wrap gap-1.5" aria-label="زمان باقی‌مانده پیشنهادها">
              {units.map((unit) => {
                const formatted = now === 0 ? '—' : toPersianDigits(String(unit.value).padStart(2, '0'));
                return (
                  <div key={unit.label} className="min-w-14 overflow-hidden rounded-xl border border-border/70 bg-background px-2 py-1.5 text-center shadow-control">
                    <div className="relative h-6 overflow-hidden">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={formatted}
                          initial={{ y: -14, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={{ y: 14, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="block text-base font-black leading-6 tabular-nums"
                        >
                          {formatted}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                    <span className="block text-[10px] text-muted-foreground">{unit.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <Link
              href="/shop?inStock=true"
              className="group inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-secondary/45 bg-secondary/10 px-4 text-xs font-bold text-foreground transition-all duration-200 hover:border-secondary hover:bg-secondary hover:text-secondary-foreground"
            >
              همه کالاهای موجود
              <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
            </Link>
          )}
          <div className="hidden items-center gap-1.5 lg:flex" role="group" aria-label="پیمایش افقی محصولات">
            <button
              type="button"
              aria-label="محصولات قبلی"
              onClick={() => scrollRail(1)}
              className="flex size-10 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:border-secondary hover:text-secondary active:scale-95"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="محصولات بعدی"
              onClick={() => scrollRail(-1)}
              className="flex size-10 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:border-secondary hover:text-secondary active:scale-95"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </SpotlightSurface>

      <div
        ref={railRef}
        className="hide-scrollbar -mx-4 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden px-4 pb-4 pt-2 touch-pan-x overscroll-x-contain sm:mx-0 sm:px-0"
      >
        {spotlight.map((product) => {
          const pct = Math.max(12, Math.min(100, Math.round((Math.min(product.stock, 100) / 100) * 100)));
          return (
            <div key={product.id} className="flex w-[82vw] shrink-0 snap-start flex-col sm:w-[45%] lg:w-[31%] xl:w-[24%]">
              <ProductCard product={product} className="h-auto flex-1" />
              <div className="mt-2 shrink-0 rounded-2xl border border-border/80 bg-card p-3">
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
                        ? 'h-full rounded-full bg-gradient-to-l from-accent to-amber-400 shadow-[0_0_8px_hsl(var(--accent)/0.5)] transition-[width] duration-500'
                        : 'h-full rounded-full bg-gradient-to-l from-secondary to-[#c8f45a] shadow-[0_0_8px_rgba(200,244,90,0.45)] transition-[width] duration-500'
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
