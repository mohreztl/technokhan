'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, BellRing, BookOpen, Check, Clock, Copy, GitCompareArrows, Headphones, Heart, MessageCircleQuestion, Minus, PackageCheck, Plus, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { SHIPPING, categoryForRawName, effectivePrice, findStoreBrand, findStoreCategory, formatToman, phoneSchema, toPersianDigits, type Article, type Product } from '@technokhan/shared';
import { productsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/store/auth-store';
import { useCart } from '@/lib/store/cart-store';
import { useWishlist } from '@/lib/store/wishlist-store';
import { COMPARE_LIMIT, useCompare, useCompareStore } from '@/lib/store/compare-store';
import { useRecentlyViewed } from '@/lib/store/recently-viewed-store';
import { useUIStore } from '@/lib/store/ui-store';
import { getRelatedCategoriesForSlug } from '@/lib/seo-linking';
import { ecommerce } from '@/lib/services/analytics';
import { handleImageError } from '@/lib/image-fallback';
import { cn } from '@/lib/utils';
import { ProductGallery } from './product-gallery';
import { ProductGrid } from './product-grid';
import { SectionHeader } from './section-header';
import { ReviewSection } from '@/components/catalog/review-section';
import { ShareButton } from '@/components/catalog/share-button';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { PriceTag } from '@/components/ui/price-tag';
import { RatingStars } from '@/components/ui/rating-stars';

export interface ProductDetailsClientProps {
  product: Product;
  related: Product[];
  inStockAlternatives?: Product[];
  relatedArticles?: Article[];
}

/** Complete purchasable product detail with variants, warranty, reviews, out-of-stock alternatives, and editorial links. */
export function ProductDetailsClient({
  product,
  related,
  inStockAlternatives = [],
  relatedArticles = [],
}: ProductDetailsClientProps) {
  const [colorId, setColorId] = React.useState(product.colors?.[0]?.id);
  const [warrantyId, setWarrantyId] = React.useState(product.warranties?.[0]?.id);
  const [quantity, setQuantity] = React.useState(1);
  const [skuCopied, setSkuCopied] = React.useState(false);
  const { user } = useAuth();
  const [alertPhone, setAlertPhone] = React.useState('');
  const [alertSubmitting, setAlertSubmitting] = React.useState(false);
  const [alertDone, setAlertDone] = React.useState<string | null>(null);
  const [alertError, setAlertError] = React.useState<string | null>(null);
  const [showDesktopSticky, setShowDesktopSticky] = React.useState(false);
  const alertInputRef = React.useRef<HTMLInputElement>(null);
  const buyBoxRef = React.useRef<HTMLDivElement>(null);
  const { addItem, openCart } = useCart();

  React.useEffect(() => {
    const el = buyBoxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowDesktopSticky(!entry?.isIntersecting),
      { threshold: 0, rootMargin: '-88px 0px 0px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const wishlist = useWishlist();
  const compare = useCompare();
  const setSupportOpen = useUIStore((state) => state.setSupportOpen);

  React.useEffect(() => {
    if (user?.phoneNumber && !alertPhone) setAlertPhone(user.phoneNumber);
  }, [user?.phoneNumber, alertPhone]);

  const submitStockAlert = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = phoneSchema.safeParse(alertPhone);
    if (!parsed.success) {
      setAlertError(parsed.error.issues[0]?.message ?? 'شماره موبایل معتبر وارد کنید');
      return;
    }
    setAlertError(null);
    setAlertSubmitting(true);
    const res = await productsApi.subscribeStockAlert(product.id, parsed.data);
    setAlertSubmitting(false);
    if (!res.ok) {
      setAlertError(res.error);
      toast.error('ثبت درخواست ناموفق بود', { description: res.error });
      return;
    }
    setAlertDone(res.data.message);
    toast.success('اطلاع‌رسانی موجودی فعال شد', { description: res.data.message });
  };

  const companionProduct = React.useMemo(
    () =>
      product.stock > 0
        ? related.find((item) => item.id !== product.id && item.stock > 0 && effectivePrice(item) > 0)
        : undefined,
    [product.id, product.stock, related]
  );
  const { items: recentSnapshots, addProduct } = useRecentlyViewed();
  const recentlyViewed = React.useMemo(() => {
    return recentSnapshots.filter((item) => item.id !== product.id).slice(0, 4);
  }, [recentSnapshots, product.id]);
  React.useEffect(() => {
    addProduct(product);
    ecommerce.viewItem({
      id: product.sku ?? product.id,
      name: product.name,
      category: product.category,
      brand: product.brand ?? undefined,
      price: effectivePrice(product) * 10,
    });
  }, [product, addProduct]);

  const copySku = async () => {
    if (!product.sku || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(product.sku);
      setSkuCopied(true);
      toast.success('کد کالا کپی شد', { description: product.sku });
      window.setTimeout(() => setSkuCopied(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };
  const color = product.colors?.find((item) => item.id === colorId);
  const warranty = product.warranties?.find((item) => item.id === warrantyId);
  const unitPrice = effectivePrice(product) + (warranty?.priceDelta ?? 0);
  const originalPrice = product.discountPrice ? product.price + (warranty?.priceDelta ?? 0) : undefined;
  const add = () => {
    const warrantyDelta = warranty?.priceDelta ?? 0;
    const selectedProduct = { ...product, price: product.price + warrantyDelta, discountPrice: product.discountPrice ? product.discountPrice + warrantyDelta : undefined };
    addItem(selectedProduct, quantity, { colorName: color?.name, warrantyId: warranty?.id, warrantyTitle: warranty?.title });
    ecommerce.addToCart({
      id: product.sku ?? product.id,
      name: product.name,
      category: product.category,
      brand: product.brand ?? undefined,
      price: unitPrice * 10,
      quantity,
    });
    toast.success(`${toPersianDigits(quantity)} عدد به سبد اضافه شد`, { description: `${product.name}${color ? ` · ${color.name}` : ''}${warranty ? ` · ${warranty.title}` : ''}` });
    openCart();
  };
  const categoryTax = categoryForRawName(product.category) ?? findStoreCategory(product.category);
  const categorySlug = categoryTax?.slug ?? encodeURIComponent(product.category);
  const categoryName = categoryTax?.name ?? product.category;
  const knownBrand = product.brand ? findStoreBrand(product.brand) : undefined;
  const siblingCategories = React.useMemo(
    () => (categoryTax ? getRelatedCategoriesForSlug(categoryTax.slug, 4) : []),
    [categoryTax]
  );
  const specs = React.useMemo(() => {
    const base = product.specifications ?? [];
    if (!product.sku || base.some((item) => item.label.includes('کد کالا') || item.label.toLowerCase() === 'sku')) {
      return base;
    }
    return [{ label: 'کد کالا', value: product.sku }, ...base];
  }, [product.sku, product.specifications]);

  return (
    <div className="container-custom pb-12 pt-5 sm:py-8 lg:pb-8">
      <Breadcrumb
        className="mb-5"
        items={[
          { label: 'خانه', href: '/' },
          { label: 'فروشگاه', href: '/shop' },
          { label: categoryName, href: `/category/${categorySlug}` },
          ...(knownBrand ? [{ label: knownBrand.nameFa, href: `/brand/${knownBrand.id}` }] : []),
          { label: product.name },
        ]}
      />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery product={product} color={color} />
        <section aria-labelledby="product-title">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="original"><ShieldCheck className="size-3.5" aria-hidden="true" /> اورجینال</Badge>
            <Badge variant={product.stock > 0 ? 'stock' : 'muted'}>{product.stock > 0 ? `موجود؛ ${toPersianDigits(product.stock)} عدد` : 'ناموجود'}</Badge>
            <Badge variant="shipping"><Truck className="size-3.5" aria-hidden="true" /> ارسال سریع</Badge>
            {product.sku && (
              <button
                type="button"
                onClick={() => void copySku()}
                title="کپی کد کالا"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-secondary/60 hover:text-foreground"
              >
                <span>کد کالا:</span>
                <span className="font-mono font-bold text-foreground tabular-nums" dir="ltr">{product.sku}</span>
                {skuCopied ? (
                  <Check className="size-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
          {product.brand && (
            knownBrand ? (
              <Link
                href={`/brand/${knownBrand.id}`}
                className="mt-4 inline-flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-1.5 text-sm font-semibold transition-colors hover:border-secondary/60"
              >
                {knownBrand.logo && (
                  <span className="flex h-7 w-12 items-center justify-center overflow-hidden rounded-md bg-white p-0.5 ring-1 ring-black/5">
                    <Image
                      src={knownBrand.logo}
                      alt={`لوگوی ${knownBrand.nameFa}`}
                      width={96}
                      height={58}
                      className="max-h-6 w-auto object-contain"
                    />
                  </span>
                )}
                <span className="text-secondary">{knownBrand.nameFa}</span>
                <span dir="ltr" className="text-xs text-muted-foreground">({knownBrand.name})</span>
              </Link>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground" dir="ltr">{product.brand}</p>
            )
          )}
          <h1 id="product-title" className="mt-2 text-balance text-3xl font-black leading-tight sm:text-4xl">{product.name}</h1>
          {product.nameEn &&
            product.nameEn !== product.name &&
            !/^product-\d+$/i.test(product.nameEn.trim()) &&
            !/%[0-9a-f]{2}/i.test(product.nameEn) && (
              <p className="mt-2 text-sm text-muted-foreground" dir="ltr">{product.nameEn}</p>
            )}
          <div className="mt-4"><RatingStars value={product.rating ?? 0} count={product.reviewCount} /></div>
          <p className="mt-5 max-w-xl text-sm leading-8 text-muted-foreground">{product.shortDescription ?? product.description}</p>
          {product.features && product.features.length > 0 && <ul className="mt-5 grid gap-2 sm:grid-cols-2">{product.features.slice(0, 4).map((feature) => <li key={feature} className="flex items-start gap-2 text-xs leading-6"><Check className="mt-1 size-3.5 shrink-0 text-secondary" aria-hidden="true" />{feature}</li>)}</ul>}
          <div ref={buyBoxRef} className="mt-6 rounded-2xl border border-secondary/25 bg-secondary/[0.06] p-5">
            <p className="mb-2 text-xs text-muted-foreground">
              {product.warranties?.length ? 'قیمت با انتخاب گارانتی' : 'قیمت روز محصول'}
            </p>
            <PriceTag price={unitPrice} originalPrice={originalPrice} size="lg" />
            {product.stock > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="size-3.5 text-secondary" aria-hidden="true" />
                  تهران: ارسال سریع ۱ روز کاری · شهرستان: {SHIPPING.estimate}
                </span>
                {unitPrice * quantity >= SHIPPING.freeThreshold ? (
                  <span className="inline-flex items-center gap-1 font-bold text-success">
                    <Truck className="size-3.5" aria-hidden="true" />
                    ارسال رایگان شامل این خرید می‌شود
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    ارسال رایگان بالای {formatToman(SHIPPING.freeThreshold)}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="mt-4 grid grid-cols-3 divide-x divide-x-reverse divide-border rounded-2xl border border-border/70 bg-card/60 text-center text-[11px] text-muted-foreground">
            <span className="flex min-h-16 flex-col items-center justify-center gap-1 px-2"><PackageCheck className="size-4 text-secondary" aria-hidden="true" />بسته‌بندی امن</span>
            <span className="flex min-h-16 flex-col items-center justify-center gap-1 px-2"><RotateCcw className="size-4 text-secondary" aria-hidden="true" />۷ روز فرصت بازگشت</span>
            <span className="flex min-h-16 flex-col items-center justify-center gap-1 px-2"><Headphones className="size-4 text-secondary" aria-hidden="true" />مشاوره تخصصی</span>
          </div>

          {product.colors && product.colors.length > 0 && <fieldset className="mt-5"><legend className="mb-3 text-sm font-bold">رنگ: <span className="font-normal text-muted-foreground">{color?.name}</span></legend><div className="flex flex-wrap gap-2">{product.colors.map((item) => <button key={item.id} type="button" aria-label={`رنگ ${item.name}`} aria-pressed={colorId === item.id} onClick={() => setColorId(item.id)} className={cn('flex min-h-11 items-center gap-2 rounded-xl border px-3 text-xs', colorId === item.id ? 'border-secondary bg-secondary/10' : 'border-border')}><span className="size-5 rounded-full border border-foreground/15" style={{ backgroundColor: item.hex }} aria-hidden="true" />{item.name}</button>)}</div></fieldset>}

          {product.warranties && product.warranties.length > 0 && <fieldset className="mt-5"><legend className="mb-3 text-sm font-bold">گارانتی</legend><div className="grid gap-2">{product.warranties.map((item) => <label key={item.id} className={cn('flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm', warrantyId === item.id ? 'border-secondary bg-secondary/10' : 'border-border')}><input type="radio" name="warranty" value={item.id} checked={warrantyId === item.id} onChange={() => setWarrantyId(item.id)} /><span className="flex-1">{item.title}</span>{item.priceDelta > 0 && <span className="text-xs text-muted-foreground tabular-nums">+ {toPersianDigits(item.priceDelta)} تومان</span>}</label>)}</div></fieldset>}

          {product.stock === 0 && (
            <div
              id="stock-alert-box"
              className="mt-5 scroll-mt-24 rounded-2xl border border-secondary/35 bg-card p-4 shadow-xs"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
                  <BellRing className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-black text-foreground">موجود شد خبرم کن</h2>
                  <p className="mt-0.5 text-xs leading-6 text-muted-foreground">
                    شماره موبایل خود را ثبت کنید تا به محض شارژ مجدد انبار، پیامک اطلاع‌رسانی برایتان ارسال شود.
                  </p>
                </div>
              </div>
              {alertDone ? (
                <p role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2.5 text-xs font-semibold text-success">
                  <Check className="size-4 shrink-0" aria-hidden="true" />
                  {alertDone}
                </p>
              ) : (
                <form onSubmit={submitStockAlert} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
                  <Input
                    ref={alertInputRef}
                    type="tel"
                    inputMode="numeric"
                    dir="ltr"
                    value={alertPhone}
                    onChange={(e) => {
                      setAlertPhone(e.target.value);
                      setAlertError(null);
                    }}
                    placeholder="09123456789"
                    aria-label="شماره موبایل برای اطلاع‌رسانی موجودی"
                    error={alertError ?? undefined}
                    containerClassName="flex-1"
                    className="h-11 text-start font-mono"
                  />
                  <Button type="submit" variant="secondary" className="min-h-11 shrink-0 px-5" loading={alertSubmitting}>
                    <BellRing className="size-4" aria-hidden="true" />
                    ثبت اطلاع‌رسانی
                  </Button>
                </form>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {product.stock > 0 ? (
              <>
                <div className="flex items-center rounded-xl border border-border" role="group" aria-label="تعداد"><Button variant="ghost" size="icon" aria-label="کاهش تعداد" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus className="size-4" aria-hidden="true" /></Button><span className="w-10 text-center font-bold tabular-nums">{toPersianDigits(quantity)}</span><Button variant="ghost" size="icon" aria-label="افزایش تعداد" disabled={quantity >= product.stock} onClick={() => setQuantity((value) => Math.min(product.stock, value + 1))}><Plus className="size-4" aria-hidden="true" /></Button></div>
                <Button size="lg" className="flex-1" onClick={add}><ShoppingBag className="size-5" aria-hidden="true" />افزودن به سبد خرید</Button>
              </>
            ) : (
              <>
                {inStockAlternatives.length > 0 && (
                  <Button
                    size="lg"
                    variant="secondary"
                    className="flex-1"
                    onClick={() =>
                      document
                        .getElementById('instock-alternatives-heading')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                  >
                    <Sparkles className="size-4" aria-hidden="true" />
                    مشاهده جایگزین‌های موجود
                  </Button>
                )}
                <Button
                  size="lg"
                  variant={inStockAlternatives.length > 0 ? 'outline' : 'secondary'}
                  className={inStockAlternatives.length > 0 ? '' : 'flex-1'}
                  onClick={() => setSupportOpen(true)}
                >
                  <MessageCircleQuestion className="size-4" aria-hidden="true" />
                  مشاوره انتخاب جایگزین
                </Button>
              </>
            )}
            <Button
              size="icon"
              variant="outline"
              aria-label="افزودن به علاقه‌مندی‌ها"
              aria-pressed={wishlist.has(product.id)}
              onClick={() => {
                const added = !wishlist.has(product.id);
                wishlist.toggle(product.id);
                toast.success(added ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد');
              }}
            >
              <Heart className={cn('size-5', wishlist.has(product.id) && 'fill-accent text-accent')} aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="افزودن به مقایسه"
              aria-pressed={compare.has(product.id)}
              onClick={() => {
                const wasCompared = compare.has(product.id);
                const selected = compare.toggle(product.id);
                if (!selected && !wasCompared && useCompareStore.getState().ids.length >= COMPARE_LIMIT) {
                  toast.error('امکان مقایسه هم‌زمان بیش از ۴ محصول نیست');
                } else {
                  toast.success(selected ? 'به فهرست مقایسه اضافه شد' : 'از فهرست مقایسه حذف شد');
                }
              }}
            >
              <GitCompareArrows className={cn('size-5', compare.has(product.id) && 'text-secondary')} aria-hidden="true" />
            </Button>
            <ShareButton
              payload={{ title: product.name, text: product.shortDescription ?? product.name }}
              size="md"
              className="size-11 rounded-xl"
            />
          </div>

          {companionProduct && (
            <div className="mt-6 rounded-2xl border border-border bg-card p-4">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-black text-secondary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                همراه این کالا بخرید (پیشنهاد مکمل موجود)
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-white">
                    <Image
                      src={product.images[0] ?? '/images/placeholder-product.webp'}
                      alt=""
                      fill
                      sizes="56px"
                      onError={handleImageError}
                      className="object-contain p-1"
                    />
                  </div>
                  <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <Link
                    href={`/product/${encodeURIComponent(companionProduct.slug ?? companionProduct.id)}`}
                    className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-border/60 bg-white"
                    aria-label={companionProduct.name}
                  >
                    <Image
                      src={companionProduct.images[0] ?? '/images/placeholder-product.webp'}
                      alt=""
                      fill
                      sizes="56px"
                      onError={handleImageError}
                      className="object-contain p-1"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${encodeURIComponent(companionProduct.slug ?? companionProduct.id)}`}
                      className="line-clamp-1 text-xs font-bold text-foreground hover:text-secondary"
                    >
                      {companionProduct.name}
                    </Link>
                    <p className="mt-0.5 text-xs font-black text-secondary tabular-nums">
                      جمع دو کالا: {formatToman(unitPrice + effectivePrice(companionProduct))}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 gap-1.5 border-secondary/50 hover:bg-secondary/10"
                  onClick={() => {
                    const warrantyDelta = warranty?.priceDelta ?? 0;
                    const selectedProduct = {
                      ...product,
                      price: product.price + warrantyDelta,
                      discountPrice: product.discountPrice ? product.discountPrice + warrantyDelta : undefined,
                    };
                    addItem(selectedProduct, 1, { colorName: color?.name, warrantyId: warranty?.id, warrantyTitle: warranty?.title });
                    addItem(companionProduct, 1);
                    toast.success('هر دو کالا به سبد خرید اضافه شدند');
                    openCart();
                  }}
                >
                  <ShoppingBag className="size-3.5" aria-hidden="true" />
                  افزودن هر دو
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      {product.stock === 0 && inStockAlternatives.length > 0 && (
        <section
          aria-labelledby="instock-alternatives-heading"
          className="mt-10 rounded-3xl border border-secondary/35 bg-secondary/[0.06] p-5 sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary">
                <Sparkles className="size-4" aria-hidden="true" />
                جایگزین‌های موجود و آماده ارسال
              </span>
              <h2 id="instock-alternatives-heading" className="mt-1 text-xl font-black text-foreground">
                این کالا موقتاً ناموجود است؛ مدل‌های موجود مشابه در {categoryName}
              </h2>
            </div>
            <Link
              href={`/category/${categorySlug}?inStock=true`}
              className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline"
            >
              مشاهده همه موجودهای {categoryName}
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <ProductGrid products={inStockAlternatives} />
        </section>
      )}

      {/* Visible stacked SSR sections with sticky jump navigation (100% SSR HTML parity for specs, description & reviews) */}
      <section aria-label="اطلاعات تکمیلی محصول" className="mt-12 space-y-8">
        <nav
          aria-label="پرش سریع به بخش‌های محصول"
          className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-4 border-y border-border/70 bg-background/90 px-4 py-2.5 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:border lg:top-[5.25rem]"
        >
          <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto">
            {specs.length > 0 && (
              <a
                href="#product-specs"
                className="inline-flex min-h-9 shrink-0 items-center rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
              >
                مشخصات فنی
              </a>
            )}
            <a
              href="#product-description"
              className="inline-flex min-h-9 shrink-0 items-center rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
            >
              نقد و بررسی تخصصی
            </a>
            <a
              href="#product-reviews"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
            >
              نظرات خریداران
              {(product.reviewCount ?? 0) > 0 && (
                <span className="rounded-full bg-secondary/15 px-1.5 py-0.5 text-[10px] font-black text-secondary tabular-nums">
                  {toPersianDigits(product.reviewCount ?? 0)}
                </span>
              )}
            </a>
          </div>
        </nav>

        {specs.length > 0 && (
          <div id="product-specs" className="scroll-mt-32 overflow-x-auto overflow-y-hidden rounded-2xl border border-border bg-card touch-pan-x overscroll-x-contain">
            <table className="w-full text-sm">
              <caption className="p-4 text-start text-base font-black text-foreground">
                مشخصات فنی {product.name}
              </caption>
              <tbody>
                {specs.map((specification) => (
                  <tr key={specification.label} className="border-t border-border">
                    <th scope="row" className="w-40 bg-muted/50 p-4 text-start font-semibold text-foreground">
                      {specification.label}
                    </th>
                    <td className="p-4 text-muted-foreground">{specification.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div id="product-description" className="scroll-mt-32 rounded-2xl border border-border bg-card p-6 sm:p-7">
          <h2 className="text-xl font-black text-foreground">
            خرید و بررسی تخصصی {product.name}
          </h2>
          <p className="mt-3 text-xs font-medium leading-7 text-foreground/80 sm:text-sm">
            {product.seoTitle ? `${product.seoTitle} — ` : ''}
            خرید {product.name} با قیمت روز، تضمین اصالت کالا و ارسال سریع در تکنو خان.
          </p>
          <p className="mt-3 whitespace-pre-line text-sm leading-8 text-muted-foreground">
            {product.description || product.shortDescription}
          </p>
          {product.features && product.features.length > 0 && (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {product.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-foreground/90">
                  <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div id="product-reviews" className="scroll-mt-32">
          <ReviewSection
            kind="product"
            targetId={product.id}
            reviews={product.reviews ?? []}
            rating={product.rating}
            reviewCount={product.reviewCount}
          />
        </div>
      </section>

      {related.length > 0 && <section className="mt-14"><SectionHeader title="تجهیزات مکمل و مرتبط" description="محصولاتی که با این انتخاب بهتر کار می‌کنند." /><ProductGrid products={related} /></section>}

      {relatedArticles.length > 0 && (
        <section aria-labelledby="product-related-articles" className="mt-14">
          <SectionHeader
            title="راهنماهای خرید و مقالات مرتبط"
            description={`مطالب تخصصی مجله تکنو خان برای انتخاب دقیق‌تر در دسته ${categoryName}`}
          />
          <div className="grid gap-4 md:grid-cols-3">
            {relatedArticles.map((article) => (
              <Link
                key={article.slug}
                href={`/blog/${article.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-secondary/60"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {article.category}
                  </span>
                  <h3 className="mt-2 font-bold leading-7 text-foreground group-hover:text-secondary">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-6 text-muted-foreground">
                    {article.excerpt}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-foreground">
                  مطالعه راهنما
                  <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {recentlyViewed.length > 0 && <section className="mt-14"><SectionHeader title="بازدیدهای اخیر" description="گجت‌هایی که پیش از این صفحه بررسی کرده‌اید." /><ProductGrid products={recentlyViewed} /></section>}

      <section aria-labelledby="product-hub-links" className="mt-12 rounded-2xl border border-border bg-card p-5">
        <h2 id="product-hub-links" className="text-sm font-black text-foreground">
          مسیرهای مرتبط برای بررسی و خرید بیشتر
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/category/${categorySlug}`}
            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-secondary/40 bg-secondary/10 px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:border-secondary"
          >
            همه مدل‌های {categoryName}
            <ArrowLeft className="size-3" aria-hidden="true" />
          </Link>
          {knownBrand && (
            <Link
              href={`/brand/${knownBrand.id}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
            >
              محصولات برند {knownBrand.nameFa} ({knownBrand.name})
            </Link>
          )}
          {siblingCategories.map((sibling) => (
            <Link
              key={sibling.slug}
              href={`/category/${sibling.slug}`}
              className="inline-flex min-h-9 items-center rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-secondary/60 hover:text-foreground"
            >
              خرید {sibling.name}
            </Link>
          ))}
        </div>
      </section>

      {/* Desktop Sticky Buy Bar — glides in once the main buy-box scrolls past the viewport */}
      <div
        aria-hidden={!showDesktopSticky}
        className={cn(
          'fixed inset-x-0 bottom-0 z-40 hidden border-t border-border/80 bg-background/95 shadow-panel backdrop-blur-xl transition-[transform,opacity] duration-300 lg:block',
          showDesktopSticky ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
        )}
      >
        <div className="container-custom flex items-center justify-between gap-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-white">
              <Image
                src={color?.image || product.images[0] || '/images/placeholder-product.webp'}
                alt=""
                fill
                sizes="48px"
                onError={handleImageError}
                className="object-contain p-1"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-foreground">{product.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {[color?.name, warranty?.title, product.stock > 0 ? 'آماده ارسال' : 'ناموجود'].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <PriceTag
              price={unitPrice * quantity}
              originalPrice={originalPrice ? originalPrice * quantity : undefined}
              size="sm"
              showDiscount={false}
            />
            {product.stock > 0 ? (
              <Button tabIndex={showDesktopSticky ? 0 : -1} className="volt-sheen min-h-11 gap-2 px-5 font-black" onClick={add}>
                <ShoppingBag className="size-4" aria-hidden="true" />
                افزودن به سبد خرید
              </Button>
            ) : (
              <Button
                variant="secondary"
                tabIndex={showDesktopSticky ? 0 : -1}
                className="min-h-11 gap-2 px-5"
                onClick={() => {
                  document.getElementById('stock-alert-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  window.setTimeout(() => alertInputRef.current?.focus(), 350);
                }}
              >
                <BellRing className="size-4" aria-hidden="true" />
                موجود شد خبرم کن
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-2xl border border-border/80 bg-background/95 px-3 py-2.5 shadow-panel backdrop-blur-xl lg:hidden">
        <PriceTag
          price={unitPrice * quantity}
          originalPrice={originalPrice ? originalPrice * quantity : undefined}
          size="sm"
          showDiscount={false}
          className="min-w-0 flex-1 flex-col items-start gap-y-0 whitespace-nowrap [&_span]:text-sm [&_del]:text-[11px]"
        />
        <Button size="icon" variant="outline" className="shrink-0" aria-label="افزودن به علاقه‌مندی‌ها" aria-pressed={wishlist.has(product.id)} onClick={() => wishlist.toggle(product.id)}><Heart className={cn('size-5', wishlist.has(product.id) && 'fill-accent text-accent')} aria-hidden="true" /></Button>
        {product.stock > 0 ? (
          <Button className="min-h-11 shrink-0 px-4 text-sm" onClick={add}>
            <ShoppingBag className="size-4" aria-hidden="true" />
            افزودن به سبد
          </Button>
        ) : (
          <Button
            variant="secondary"
            className="min-h-11 shrink-0 px-4 text-sm"
            onClick={() => {
              document.getElementById('stock-alert-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              window.setTimeout(() => alertInputRef.current?.focus(), 350);
            }}
          >
            <BellRing className="size-4" aria-hidden="true" />
            موجود شد خبرم کن
          </Button>
        )}
      </div>
    </div>
  );
}
