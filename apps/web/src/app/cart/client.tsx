'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { Product } from '@technokhan/shared';
import {
  ROUTES,
  SHIPPING,
  discountPercent,
  effectivePrice,
  formatToman,
  getFeaturedProducts,
  toEnglishDigits,
  toPersianDigits,
} from '@technokhan/shared';
import { RollingNumber } from '@/components/creative';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toaster';
import { ProductCard } from '@/components/storefront/product-card';
import { useRequireAuth } from '@/lib/hooks/use-require-auth';
import { useProducts, useValidateCoupon } from '@/lib/hooks';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { handleImageError } from '@/lib/image-fallback';
import { cartItemKey, useCart, useCartStore, type CartItem } from '@/lib/store/cart-store';
import { useHydrated } from '@/lib/store/hydration';
import { cn } from '@/lib/utils';

const MAX_QTY = 50;

/* ------------------------------------------------------------------ */
/* Line item                                                           */
/* ------------------------------------------------------------------ */

function QuantityStepper({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex h-11 items-center rounded-xl border border-border bg-background" role="group" aria-label="تعداد">
      <button
        type="button"
        aria-label="کاهش تعداد"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className="flex h-11 w-11 items-center justify-center rounded-s-xl transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="min-w-10 text-center text-sm font-bold tabular-nums" aria-live="polite">
        {toPersianDigits(String(value))}
      </span>
      <button
        type="button"
        aria-label="افزایش تعداد"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="flex h-11 w-11 items-center justify-center rounded-e-xl transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function CartLine({
  item,
  onQuantity,
  onRemove,
}: {
  item: CartItem;
  onQuantity: (qty: number) => void;
  onRemove: () => void;
}) {
  const { product, quantity } = item;
  const unit = effectivePrice(product);
  const percent = discountPercent(product);
  const href = `/product/${encodeURIComponent(product.slug ?? product.id)}`;
  const max = Math.min(MAX_QTY, product.stock > 0 ? product.stock : MAX_QTY);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 48, transition: { duration: 0.2 } }}
      className="glass-effect flex gap-3 rounded-2xl p-3"
    >
      <Link
        href={href}
        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-white"
        aria-label={product.name}
      >
        {product.images[0] && (
          <Image src={product.images[0]} alt="" fill sizes="96px" onError={handleImageError} className="object-contain p-1.5" />
        )}
        {percent > 0 && (
          <span className="absolute inset-s-1 top-1 rounded-md bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-destructive-foreground">
            ٪{toPersianDigits(String(percent))}
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {product.brand && <p className="text-xs text-muted-foreground">{product.brand}</p>}
            <Link href={href} className="line-clamp-2 text-sm font-semibold leading-6 hover:text-secondary">
              {product.name}
            </Link>
            {item.selection && <p className="mt-1 text-[11px] text-muted-foreground">{[item.selection.colorName, item.selection.warrantyTitle].filter(Boolean).join(' · ')}</p>}
          </div>
          <IconButton
            label={`حذف ${product.name}`}
            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            variant="ghost"
            size="sm"
            onClick={onRemove}
            className="-me-2 -mt-1 text-muted-foreground hover:text-destructive"
          />
        </div>

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
          <span className="whitespace-nowrap text-sm font-bold">{formatToman(unit)}</span>
          {percent > 0 && (
            <span className="whitespace-nowrap text-xs text-muted-foreground line-through">{formatToman(product.price)}</span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <QuantityStepper value={quantity} max={max} onChange={onQuantity} />
          <div className="shrink-0 text-end">
            <p className="text-[11px] text-muted-foreground">جمع</p>
            <p className="whitespace-nowrap text-sm font-black text-secondary tabular-nums">{formatToman(unit * quantity)}</p>
          </div>
        </div>
      </div>
    </motion.li>
  );
}

/* ------------------------------------------------------------------ */
/* Coupon                                                              */
/* ------------------------------------------------------------------ */

function CouponBox({ subtotal }: { subtotal: number }) {
  const { couponCode, setCoupon } = useCart();
  const validate = useValidateCoupon();
  const [code, setCode] = useState(couponCode ?? '');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCode(couponCode ?? '');
    if (!couponCode) setMessage(null);
  }, [couponCode]);

  const apply = async () => {
    const normalized = toEnglishDigits(code).trim().toUpperCase();
    if (!normalized) return;
    setMessage(null);
    try {
      const r = await validate.mutateAsync({ code: normalized, subtotal });
      if (r.valid) {
        setCoupon(r.code ?? normalized, r.coupon);
        setCode(r.code ?? normalized);
        setMessage({ ok: true, text: r.message ?? `تخفیف ${formatToman(r.discount)} اعمال شد` });
        showToast.success('کد تخفیف اعمال شد', formatToman(r.discount));
      } else {
        setCoupon(null);
        setMessage({ ok: false, text: r.message ?? 'کد تخفیف نامعتبر است' });
      }
    } catch (e) {
      setCoupon(null);
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'بررسی کد ناموفق بود' });
    }
  };

  const remove = () => {
    setCoupon(null);
    setCode('');
    setMessage(null);
  };

  return (
    <div className="glass-effect rounded-2xl p-4">
      <div className="flex items-end gap-2">
        <Input
          id="coupon-code"
          label="کد تخفیف"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void apply();
            }
          }}
          placeholder="مثلاً TECH10"
          dir="ltr"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="font-mono uppercase tracking-widest"
          startIcon={<Tag className="h-5 w-5" aria-hidden="true" />}
          containerClassName="flex-1"
          disabled={!!couponCode}
        />
        {couponCode ? (
          <Button variant="outline" size="lg" onClick={remove} aria-label="حذف کد تخفیف">
            <X className="h-4 w-4" aria-hidden="true" />
            حذف
          </Button>
        ) : (
          <Button size="lg" onClick={apply} loading={validate.isPending} disabled={!code.trim()}>
            اعمال
          </Button>
        )}
      </div>
      {(message || couponCode) && (
        <p
          role="status"
          className={cn(
            'mt-2 flex items-center gap-1 text-xs',
            (message?.ok ?? true) ? 'text-success' : 'text-destructive'
          )}
        >
          {(message?.ok ?? true) && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          {message?.text ?? `کد ${couponCode} فعال است`}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Totals                                                              */
/* ------------------------------------------------------------------ */

function Row({ label, value, muted }: { label: React.ReactNode; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 text-sm', muted && 'text-muted-foreground')}>
      <dt>{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function TotalsCard({ totals }: { totals: ReturnType<typeof useCart>['totals'] }) {
  const reduced = useReducedMotion();
  const netSubtotal = Math.max(0, totals.subtotal - totals.couponDiscount);
  const remaining = Math.max(0, SHIPPING.freeThreshold - netSubtotal);
  const progress = Math.min(100, Math.round((netSubtotal / SHIPPING.freeThreshold) * 100));

  return (
    <div className="glass-effect-strong rounded-2xl p-5">
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className={cn('flex items-center gap-1 font-medium', remaining === 0 && 'text-success')}>
            <Truck className="h-4 w-4 text-secondary" aria-hidden="true" />
            {remaining > 0 ? `${formatToman(remaining)} تا ارسال رایگان` : 'ارسال رایگان فعال شد!'}
          </span>
          <span className="text-muted-foreground">{toPersianDigits(String(progress))}٪</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="پیشرفت تا ارسال رایگان">
          <motion.div
            className={cn(
              'h-full rounded-full',
              remaining === 0 ? 'bg-success' : 'bg-linear-to-l from-secondary to-secondary/70'
            )}
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>
      </div>

      <dl className="space-y-2.5">
        <Row label={`قیمت کالاها (${toPersianDigits(String(totals.count))} عدد)`} value={formatToman(totals.listTotal)} />
        {totals.productDiscount > 0 && (
          <Row label="تخفیف محصولات" value={<span className="text-success">− {formatToman(totals.productDiscount)}</span>} />
        )}
        {totals.couponDiscount > 0 && (
          <Row
            label="کد تخفیف"
            value={<span className="text-success">− {formatToman(totals.couponDiscount)}</span>}
          />
        )}
        <Row
          label="هزینهٔ ارسال"
          value={totals.shipping === 0 ? <span className="text-success">رایگان</span> : formatToman(totals.shipping)}
        />
        <div className="flex items-baseline justify-between gap-3 border-t border-border/50 pt-3">
          <dt className="font-bold">مبلغ قابل پرداخت</dt>
          <dd className="text-xl font-black text-secondary">
            <RollingNumber value={totals.total} />
            <span className="ms-1 text-sm font-medium text-foreground">تومان</span>
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">زمان تحویل تقریبی: {SHIPPING.estimate}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty & skeleton                                                    */
/* ------------------------------------------------------------------ */

function EmptyCart({ featured }: { featured: Product[] }) {
  const { addItem } = useCart();
  return (
    <div className="container-custom pb-16">
      <div className="mx-auto flex max-w-md flex-col items-center py-10 text-center">
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 18 }}
          className="mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-secondary/10 text-secondary"
        >
          <ShoppingBag className="h-12 w-12" aria-hidden="true" />
        </motion.div>
        <h1 className="text-2xl font-black">سبد خرید شما خالی است</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          گجت‌ها و لوازم جانبی دیجیتال را ببینید یا پیش از انتخاب، راهنمای تخصصی تکنو خان را بخوانید.
        </p>
        <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Button size="lg" asChild>
            <Link href="/shop?inStock=true">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              مشاهدهٔ کالاهای موجود
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href={ROUTES.BLOG}>
              <BookOpen className="h-5 w-5" aria-hidden="true" />
              خواندن مجله تکنو
            </Link>
          </Button>
        </div>
      </div>

      {featured.length > 0 && (
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">پیشنهاد تکنو خان</h2>
            <Link href="/shop" className="flex items-center gap-1 text-sm text-secondary hover:underline">
              همهٔ محصولات
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="container-custom pb-16" aria-busy="true" aria-label="در حال بارگذاری سبد خرید">
      <Skeleton className="mb-6 h-8 w-40" />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[136px] rounded-2xl" />
          ))}
        </div>
        <div className="mt-6 space-y-4 lg:mt-0">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function CartPageClient() {
  const router = useRouter();
  const hydrated = useHydrated(useCartStore);
  const { items, totals, updateQuantity, removeItem, addItem } = useCart();
  const ensureAuth = useRequireAuth();
  const liveRecommendations = useProducts({ inStock: true, limit: 8, sortBy: 'popular' });
  const featured = useMemo(
    () => (liveRecommendations.products.length > 0 ? liveRecommendations.products.slice(0, 4) : getFeaturedProducts(4)),
    [liveRecommendations.products]
  );
  const remainingForFreeShipping = Math.max(0, SHIPPING.freeThreshold - totals.subtotal);
  const gapFillers = useMemo(() => {
    if (remainingForFreeShipping <= 0) return [];
    const inCart = new Set(items.map((i) => i.product.id));
    return liveRecommendations.products
      .filter((p) => p.stock > 0 && effectivePrice(p) > 0 && !inCart.has(p.id))
      .sort((a, b) => Math.abs(effectivePrice(a) - remainingForFreeShipping) - Math.abs(effectivePrice(b) - remainingForFreeShipping))
      .slice(0, 3);
  }, [items, liveRecommendations.products, remainingForFreeShipping]);

  const handleRemove = (item: CartItem) => {
    removeItem(item.product.id, item.selection);
    toast(`«${item.product.name}» از سبد حذف شد`, {
      action: {
        label: 'بازگردانی',
        onClick: () => addItem(item.product, item.quantity, item.selection),
      },
    });
  };

  const goCheckout = () => {
    if (ensureAuth(ROUTES.CHECKOUT)) router.push(ROUTES.CHECKOUT);
  };

  if (!hydrated) return <CartSkeleton />;
  if (items.length === 0) return <EmptyCart featured={featured} />;

  return (
    <div className="container-custom pb-36 pt-5 sm:pt-8 lg:pb-16">
      <header className="mb-6 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">سبد خرید</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {toPersianDigits(String(totals.count))} کالا در سبد شما
          </p>
        </div>
        <Link href="/shop" className="hidden items-center gap-1 text-sm text-secondary hover:underline sm:flex">
          ادامهٔ خرید
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
        <section aria-label="اقلام سبد">
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <CartLine
                  key={cartItemKey(item)}
                  item={item}
                  onQuantity={(qty) => updateQuantity(item.product.id, qty, item.selection)}
                  onRemove={() => handleRemove(item)}
                />
              ))}
            </AnimatePresence>
          </ul>
          <Button variant="ghost" className="mt-4 sm:hidden" asChild>
            <Link href="/shop">
              ادامهٔ خرید
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>

          {gapFillers.length > 0 && (
            <section
              aria-labelledby="cart-gap-filler-title"
              className="mt-6 rounded-2xl border border-secondary/30 bg-secondary/[0.05] p-4 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 id="cart-gap-filler-title" className="flex items-center gap-2 text-sm font-black text-foreground">
                  <Sparkles className="size-4 text-secondary" aria-hidden="true" />
                  فقط {formatToman(remainingForFreeShipping)} تا ارسال رایگان!
                </h2>
                <span className="text-xs text-muted-foreground">افزودن سریع کالاهای پرکاربرد</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {gapFillers.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-2.5 sm:flex-col sm:items-stretch"
                  >
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-white sm:h-28 sm:w-full">
                      {product.images[0] && (
                        <Image
                          src={product.images[0]}
                          alt={product.name}
                          fill
                          sizes="160px"
                          onError={handleImageError}
                          className="object-contain p-1.5"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-bold leading-5 text-foreground">{product.name}</p>
                      <p className="mt-1 text-xs font-black text-secondary tabular-nums">
                        {formatToman(effectivePrice(product))}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="shrink-0 gap-1 sm:w-full"
                      onClick={() => {
                        addItem(product, 1);
                        toast.success('به سبد خرید اضافه شد', { description: product.name });
                      }}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      افزودن
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>

        <aside className="mt-6 space-y-4 lg:sticky lg:top-24 lg:mt-0">
          <CouponBox subtotal={totals.subtotal} />
          <TotalsCard totals={totals} />
          <Button size="xl" className="hidden w-full lg:flex" onClick={goCheckout}>
            ادامه به تسویه‌حساب
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
        </aside>
      </div>

      {/* mobile sticky total bar (floating cleanly above the redesigned bottom dock) */}
      <div className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md lg:hidden">
        <div className="glass-effect-strong rounded-2xl border border-border/70 px-3.5 py-2.5 shadow-panel">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted-foreground">مبلغ قابل پرداخت</p>
              <p className="truncate text-base font-black leading-tight text-secondary">
                <RollingNumber value={totals.total} />
                <span className="ms-1 text-xs font-medium text-foreground">تومان</span>
              </p>
            </div>
            <Button size="lg" className="min-h-11 shrink-0 px-4 text-sm sm:min-w-[160px]" onClick={goCheckout}>
              ادامه به تسویه‌حساب
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
