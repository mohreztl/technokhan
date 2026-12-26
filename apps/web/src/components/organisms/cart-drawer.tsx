'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  ROUTES,
  SHIPPING,
  effectivePrice,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
} from '@technokhan/shared';
import { cn } from '@/lib/utils';
import { cartItemKey, useCart, type CartItem } from '@/lib/store/cart-store';
import { useProducts } from '@/lib/hooks/use-products';
import { useValidateCoupon } from '@/lib/hooks/use-orders';
import { useIsMobile } from '@/lib/hooks/use-media-query';
import { useBodyScrollLock } from '@/lib/hooks/use-body-scroll-lock';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { BottomSheet, useFocusTrap } from '@/components/ui/bottom-sheet';
import { showToast } from '@/components/ui/toaster';
import { handleImageError } from '@/lib/image-fallback';
import { springSheet } from '@/lib/animation-variants';

/* ------------------------------------------------------------------ */
/* Pieces shared by the mobile sheet and the desktop drawer            */
/* ------------------------------------------------------------------ */

function EmptyCart({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex h-full min-h-72 flex-col items-center justify-center py-10 text-center">
      <div className="relative mb-5">
        <span className="absolute inset-0 rounded-full bg-secondary/20 blur-2xl" aria-hidden="true" />
        <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-linear-to-br from-primary/15 to-secondary/25 ring-1 ring-secondary/30">
          <ShoppingBag className="h-11 w-11 text-primary dark:text-secondary" aria-hidden="true" />
        </span>
      </div>
      <h3 className="mb-1 text-lg font-bold text-foreground">سبد خرید شما خالی است</h3>
      <p className="mb-6 max-w-xs text-sm text-muted-foreground">
        گجت موردنظر خود را به سبد اضافه کنید تا اینجا ببینید
      </p>
      <Button asChild variant="primary" className="gap-2">
        <Link href="/shop" onClick={onClose}>
          مشاهده محصولات
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

function CartLine({
  item,
  onRemove,
  onQuantity,
  onNavigate,
}: {
  item: CartItem;
  onRemove: () => void;
  onQuantity: (q: number) => void;
  onNavigate: () => void;
}) {
  const { product, quantity } = item;
  const unit = effectivePrice(product);
  const hasDiscount = unit < product.price;
  const maxQty = product.stock > 0 ? product.stock : 99;

  const productHref = `/product/${encodeURIComponent(product.slug ?? product.id)}`;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -60, transition: { duration: 0.2 } }}
      transition={springSheet}
      className="flex gap-3 rounded-2xl border border-border/40 bg-card/60 p-3"
    >
      <Link
        href={productHref}
        onClick={onNavigate}
        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-white"
        aria-label={product.name}
      >
        {product.images[0] ? (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="80px"
            onError={handleImageError}
            className="object-contain p-1.5"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center">
            <ShoppingBag className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
              <Link href={productHref} onClick={onNavigate} className="hover:text-secondary">
                {product.name}
              </Link>
            </h4>
            {item.selection && <p className="mt-1 text-[11px] text-muted-foreground">{[item.selection.colorName, item.selection.warrantyTitle].filter(Boolean).join(' · ')}</p>}
          </div>
          <IconButton
            label={`حذف ${product.name}`}
            icon={<Trash2 />}
            size="sm"
            className="-me-2 -mt-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={onRemove}
          />
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold text-primary dark:text-secondary tabular-nums">
              {formatToman(unit * quantity)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-muted-foreground line-through tabular-nums">
                {formatToman(product.price * quantity)}
              </span>
            )}
          </div>

          <div
            className="flex items-center rounded-xl border border-border/50 bg-background/60"
            role="group"
            aria-label={`تعداد ${product.name}`}
          >
            <IconButton
              label="کاهش تعداد"
              icon={<Minus />}
              size="sm"
              className="rounded-xl"
              onClick={() => onQuantity(quantity - 1)}
            />
            <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite">
              {toPersianDigits(quantity)}
            </span>
            <IconButton
              label="افزایش تعداد"
              icon={<Plus />}
              size="sm"
              className="rounded-xl"
              disabled={quantity >= maxQty}
              onClick={() => onQuantity(quantity + 1)}
            />
          </div>
        </div>
      </div>
    </motion.li>
  );
}

function CouponField() {
  const { couponCode, setCoupon, totals } = useCart();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const validate = useValidateCoupon();
  const { coupon } = totals;

  useEffect(() => {
    if (!couponCode) setCode('');
  }, [couponCode]);

  // Codes live in the database now, so only the API can say whether one is real.
  const apply = async () => {
    const trimmed = toEnglishDigits(code).trim().toUpperCase();
    if (!trimmed) return;
    setError(null);
    try {
      const r = await validate.mutateAsync({ code: trimmed, subtotal: totals.subtotal });
      if (r.valid) setCoupon(r.code ?? trimmed, r.coupon);
      else {
        setCoupon(null);
        setError(r.message || 'کد تخفیف نامعتبر است');
      }
    } catch (e) {
      setCoupon(null);
      setError(e instanceof Error ? e.message : 'بررسی کد ناموفق بود');
    }
  };

  if (couponCode && coupon.valid) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2 text-sm">
        <Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-foreground">
          کد <span className="font-mono font-bold" dir="ltr">{couponCode}</span> اعمال شد
          {coupon.message ? ` · ${coupon.message}` : ''}
        </span>
        <IconButton
          label="حذف کد تخفیف"
          icon={<X />}
          size="sm"
          onClick={() => setCoupon(null)}
        />
      </div>
    );
  }

  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        void apply();
      }}
    >
      <div className="flex items-center gap-2">
        <label htmlFor="cart-coupon" className="sr-only">
          کد تخفیف
        </label>
        <div className="relative flex-1">
          <Ticket
            className="pointer-events-none absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="cart-coupon"
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="کد تخفیف دارید؟"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
            }}
            className="h-11 w-full rounded-xl border border-input bg-background/70 ps-9 pe-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-transparent focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="h-11"
          loading={validate.isPending}
          disabled={!code.trim()}
        >
          اعمال
        </Button>
      </div>
      {(error || (couponCode && !coupon.valid && coupon.message)) && (
        <p className="text-xs text-destructive" role="alert">
          {error ?? coupon.message}
        </p>
      )}
    </form>
  );
}

function Totals() {
  const { totals } = useCart();
  const row = 'flex items-center justify-between text-sm';
  // Match pricing engine: shipping threshold is evaluated on post-coupon net subtotal
  const netSubtotal = Math.max(0, totals.subtotal - totals.couponDiscount);
  const remaining = Math.max(0, SHIPPING.freeThreshold - netSubtotal);
  const progress = Math.min(100, Math.round((netSubtotal / SHIPPING.freeThreshold) * 100));

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border/60 bg-background/60 p-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className={cn('flex items-center gap-1.5 font-semibold', remaining === 0 ? 'text-success' : 'text-foreground')}>
            <Truck className="size-3.5 shrink-0 text-secondary" aria-hidden="true" />
            {remaining > 0 ? `${formatToman(remaining)} تا ارسال رایگان` : 'ارسال رایگان برای سفارش شما فعال شد!'}
          </span>
          <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
            {toPersianDigits(progress)}٪
          </span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="پیشرفت تا ارسال رایگان"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-300',
              remaining === 0 ? 'bg-success' : 'bg-secondary'
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <dl className="space-y-1.5">
        <div className={row}>
          <dt className="text-muted-foreground">جمع کالاها</dt>
          <dd className="tabular-nums">{formatToman(totals.listTotal)}</dd>
        </div>
        {totals.productDiscount > 0 && (
          <div className={row}>
            <dt className="text-muted-foreground">تخفیف محصولات</dt>
            <dd className="text-success tabular-nums">{formatToman(totals.productDiscount)}-</dd>
          </div>
        )}
        {totals.couponDiscount > 0 && (
          <div className={row}>
            <dt className="text-muted-foreground">کد تخفیف</dt>
            <dd className="text-success tabular-nums">{formatToman(totals.couponDiscount)}-</dd>
          </div>
        )}
        <div className={row}>
          <dt className="text-muted-foreground">هزینه ارسال</dt>
          <dd className={cn('tabular-nums', totals.shipping === 0 && 'font-semibold text-success')}>
            {totals.shipping === 0 ? 'رایگان' : formatToman(totals.shipping)}
          </dd>
        </div>
        <div className="flex items-center justify-between border-t border-border/40 pt-2">
          <dt className="font-bold text-foreground">مبلغ قابل پرداخت</dt>
          <dd className="text-lg font-black text-primary dark:text-secondary tabular-nums">
            {formatToman(totals.total)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function CartActions({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="h-12">
          <Link href={ROUTES.CART} onClick={onClose}>
            مشاهده سبد کامل
          </Link>
        </Button>
        <Button asChild variant="secondary" className="h-12 gap-2 shadow-glow-secondary">
          <Link href={ROUTES.CHECKOUT} onClick={onClose}>
            تسویه حساب
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** In-stock affordable accessories suggested to help the shopper unlock free shipping. */
function FreeShippingGapFiller() {
  const { items, totals, addItem } = useCart();
  const remaining = Math.max(0, SHIPPING.freeThreshold - totals.subtotal);
  const needsGapFiller = remaining > 0 && remaining <= SHIPPING.freeThreshold;
  const { products } = useProducts(
    { inStock: true, limit: 12, sortBy: 'price', sortOrder: 'asc' },
    { enabled: needsGapFiller }
  );

  const suggestions = useMemo(() => {
    if (!needsGapFiller) return [];
    const inCartIds = new Set(items.map((i) => i.product.id));
    return products
      .filter((p) => p.stock > 0 && effectivePrice(p) > 0 && !inCartIds.has(p.id))
      .sort((a, b) => Math.abs(effectivePrice(a) - remaining) - Math.abs(effectivePrice(b) - remaining))
      .slice(0, 2);
  }, [items, needsGapFiller, products, remaining]);

  if (suggestions.length === 0) return null;

  return (
    <div className="rounded-2xl border border-secondary/30 bg-secondary/[0.05] p-3">
      <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-foreground">
        <Sparkles className="size-3.5 text-secondary" aria-hidden="true" />
        تکمیل سبد برای ارسال رایگان ({formatToman(remaining)} مانده)
      </p>
      <ul className="space-y-2">
        {suggestions.map((product) => (
          <li
            key={product.id}
            className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-background/85 p-2"
          >
            <div className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-white">
              {product.images[0] && (
                <Image
                  src={product.images[0]}
                  alt=""
                  fill
                  sizes="44px"
                  onError={handleImageError}
                  className="object-contain p-1"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">{product.name}</p>
              <p className="text-[11px] font-bold text-secondary tabular-nums">
                {formatToman(effectivePrice(product))}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 shrink-0 px-2.5 text-xs"
              onClick={() => {
                addItem(product, 1);
                toast.success('به سبد اضافه شد', { description: product.name });
              }}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              افزودن
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartBody({ onClose }: { onClose: () => void }) {
  const { items, removeItem, updateQuantity, addItem } = useCart();

  if (items.length === 0) return <EmptyCart onClose={onClose} />;

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <CartLine
              key={cartItemKey(item)}
              item={item}
              onNavigate={onClose}
              onRemove={() => {
                removeItem(item.product.id, item.selection);
                toast(`«${item.product.name}» از سبد حذف شد`, {
                  action: {
                    label: 'بازگردانی',
                    onClick: () => addItem(item.product, item.quantity, item.selection),
                  },
                });
              }}
              onQuantity={(q) => updateQuantity(item.product.id, q, item.selection)}
            />
          ))}
        </AnimatePresence>
      </ul>
      <FreeShippingGapFiller />
      <CouponField />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Desktop drawer                                                      */
/* ------------------------------------------------------------------ */

function DesktopDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, totalItems } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(open);
  useFocusTrap(panelRef, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            tabIndex={-1}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={springSheet}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border/50 bg-background shadow-2xl outline-hidden"
          >
            <div className="flex items-center justify-between border-b border-border/50 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary dark:text-secondary">
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="cart-drawer-title" className="text-lg font-bold text-foreground">
                    سبد خرید
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {toPersianDigits(totalItems)} محصول
                  </p>
                </div>
              </div>
              <IconButton label="بستن سبد خرید" icon={<X />} onClick={onClose} />
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4">
              <CartBody onClose={onClose} />
            </div>

            {items.length > 0 && (
              <div className="space-y-4 border-t border-border/50 bg-card p-5">
                <Totals />
                <CartActions onClose={onClose} />
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Entry                                                               */
/* ------------------------------------------------------------------ */

/** Cart overlay: bottom sheet below `lg`, right-anchored drawer above. */
export const CartDrawer: React.FC = () => {
  const { isOpen, closeCart, items, totalItems } = useCart();
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <BottomSheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) closeCart();
        }}
        title="سبد خرید"
        description={
          totalItems > 0 ? `${toPersianDigits(totalItems)} محصول` : 'هنوز چیزی اضافه نکرده‌اید'
        }
        snapPoints={[0.85]}
        footer={
          items.length > 0 ? (
            <div className="space-y-3">
              <Totals />
              <CartActions onClose={closeCart} />
            </div>
          ) : undefined
        }
      >
        <CartBody onClose={closeCart} />
      </BottomSheet>
    );
  }

  return <DesktopDrawer open={isOpen} onClose={closeCart} />;
};
