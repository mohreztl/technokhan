'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueries } from '@tanstack/react-query';
import { Check, GitCompareArrows, Share2, ShoppingBag, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  effectivePrice,
  findProduct,
  formatToman,
  toPersianDigits,
  type Product,
} from '@technokhan/shared';
import { productsApi } from '@/lib/api/endpoints';
import { useCartStore } from '@/lib/store/cart-store';
import { useCompare, useCompareStore } from '@/lib/store/compare-store';
import { useHydrated } from '@/lib/store/hydration';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { RatingStars } from '@/components/ui/rating-stars';
import { Skeleton } from '@/components/ui/skeleton';
import { handleImageError } from '@/lib/image-fallback';
import { cn } from '@/lib/utils';

/** Side-by-side comparison of up to four live catalog products with spec diffing and direct Add-to-Cart. */
export function CompareClient() {
  const searchParams = useSearchParams();
  const compare = useCompare();
  const hydrated = useHydrated(useCompareStore);
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);
  const [onlyDifferences, setOnlyDifferences] = React.useState(false);

  // Hydrate shareable `/compare?ids=slug1,slug2` URLs into the compare list once
  const sharedParam = searchParams.get('ids');
  const hydratedShareRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!hydrated || !sharedParam || hydratedShareRef.current === sharedParam) return;
    hydratedShareRef.current = sharedParam;
    const incoming = sharedParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    for (const id of incoming) {
      if (!useCompareStore.getState().ids.includes(id)) {
        useCompareStore.getState().add(id);
      }
    }
  }, [hydrated, sharedParam]);

  const queries = useQueries({
    queries: compare.ids.map((id) => ({
      queryKey: ['compare-product', id],
      queryFn: async () => {
        const bundled = findProduct(id);
        if (bundled) return bundled;
        const res = await productsApi.get(id);
        if (!res.ok) return null;
        return res.data;
      },
      enabled: hydrated,
      staleTime: 60_000,
    })),
  });

  // Automatically prune deleted/stale product IDs so Navbar never shows a phantom compare badge
  React.useEffect(() => {
    if (!hydrated || compare.ids.length === 0) return;
    queries.forEach((q, idx) => {
      const id = compare.ids[idx];
      if (id && q.isFetched && !q.isFetching && q.data === null) {
        useCompareStore.getState().remove(id);
      }
    });
  }, [hydrated, compare.ids, queries]);

  const isLoading = !hydrated || queries.some((q) => q.isLoading);
  const products = React.useMemo(
    () => queries.map((q) => q.data).filter((p): p is Product => Boolean(p)),
    [queries]
  );

  const shareComparison = async () => {
    if (typeof window === 'undefined' || products.length === 0) return;
    const idsParam = products.map((p) => p.slug ?? p.id).join(',');
    const shareUrl = `${window.location.origin}/compare?ids=${encodeURIComponent(idsParam)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'مقایسه محصولات تکنو خان', url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      toast.success('لینک مقایسه کپی شد', { description: 'می‌توانید این جدول مقایسه را برای دوستانتان ارسال کنید.' });
    } catch {
      /* user cancelled share */
    }
  };

  const allSpecLabels = React.useMemo(
    () => [
      ...new Set(
        products.flatMap((product) => product.specifications?.map((spec) => spec.label) ?? [])
      ),
    ],
    [products]
  );

  const visibleSpecLabels = React.useMemo(() => {
    if (!onlyDifferences || products.length < 2) return allSpecLabels;
    return allSpecLabels.filter((label) => {
      const values = products.map(
        (p) => p.specifications?.find((s) => s.label === label)?.value ?? '—'
      );
      return new Set(values).size > 1;
    });
  }, [allSpecLabels, onlyDifferences, products]);

  const lowestInStockPrice = React.useMemo(() => {
    const prices = products.filter((p) => p.stock > 0).map((p) => effectivePrice(p));
    return prices.length > 1 ? Math.min(...prices) : null;
  }, [products]);

  if (isLoading) {
    return (
      <div className="container-custom py-10" aria-busy="true">
        <header className="mb-6">
          <h1 className="text-3xl font-black">مقایسه تخصصی محصولات تکنو خان</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            در حال بارگذاری لیست مقایسه قیمت، موجودی و مشخصات فنی گجت‌های انتخاب‌شده…
          </p>
        </header>
        <Skeleton className="h-[420px] rounded-2xl" />
        <CompareGuide />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="container-custom py-10">
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-dashed border-border p-8 text-center">
          <GitCompareArrows className="size-12 text-secondary" aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-black sm:text-3xl">مقایسه تخصصی محصولات تکنو خان</h1>
          <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
            هنوز محصولی انتخاب نکرده‌اید. از کارت هر محصول یا صفحه جزئیات، تا ۴ کالا را کنار هم قرار دهید تا قیمت روز، موجودی و جدول مشخصات فنی آن‌ها را دقیق مقایسه کنید.
          </p>
          <Button asChild className="mt-6">
            <Link href="/shop?inStock=true">انتخاب محصول برای مقایسه</Link>
          </Button>
        </div>
        <CompareGuide />
      </div>
    );
  }

  return (
    <div className="container-custom py-8 sm:py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">مقایسه تخصصی محصولات</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {toPersianDigits(products.length)} محصول از حداکثر ۴ محصول انتخاب شده است
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {products.length >= 2 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-1.5">
              <span className="text-xs font-bold text-foreground">فقط تفاوت‌ها</span>
              <Switch
                checked={onlyDifferences}
                onCheckedChange={setOnlyDifferences}
                label="فقط تفاوت‌ها"
              />
            </div>
          )}
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void shareComparison()}>
            <Share2 className="size-4" aria-hidden="true" /> اشتراک مقایسه
          </Button>
          <Button variant="ghost" onClick={compare.clear}>
            <Trash2 className="size-4" aria-hidden="true" /> پاک کردن همه
          </Button>
        </div>
      </header>

      <div
        className="overflow-x-auto overflow-y-hidden rounded-2xl border border-border bg-card shadow-xs touch-pan-x overscroll-x-contain"
        tabIndex={0}
        role="region"
        aria-label="جدول مقایسه محصولات"
      >
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="sr-only">مقایسه قیمت، موجودی و مشخصات فنی محصولات انتخاب‌شده</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="sticky start-0 z-10 w-36 bg-card/95 p-4 text-start align-middle font-bold backdrop-blur-sm shadow-[-4px_0_12px_-8px_rgba(0,0,0,0.2)] sm:w-44">
                محصول
              </th>
              {products.map((product) => {
                const href = `/product/${encodeURIComponent(product.slug ?? product.id)}`;
                const isBestPrice =
                  lowestInStockPrice !== null &&
                  product.stock > 0 &&
                  effectivePrice(product) === lowestInStockPrice;
                return (
                  <th key={product.id} scope="col" className="min-w-56 bg-card p-4 align-top">
                    <div className="relative flex flex-col items-center text-center">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="absolute -top-2 -end-2"
                        aria-label={`حذف ${product.name}`}
                        onClick={() => compare.remove(product.id)}
                      >
                        <X className="size-4" aria-hidden="true" />
                      </Button>
                      <Link
                        href={href}
                        className="relative block size-28 overflow-hidden rounded-2xl bg-white ring-1 ring-border/60"
                      >
                        <Image
                          src={product.images[0] ?? '/images/placeholder-product.webp'}
                          alt={product.name}
                          fill
                          sizes="112px"
                          onError={handleImageError}
                          className="object-contain p-2"
                        />
                      </Link>
                      <h2 className="mt-3 line-clamp-2 text-sm font-bold leading-6 text-foreground">
                        <Link href={href} className="hover:text-secondary">
                          {product.name}
                        </Link>
                      </h2>
                      <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                        {product.brand && <Badge variant="outline" size="sm">{product.brand}</Badge>}
                        {isBestPrice && (
                          <Badge variant="original" size="sm">
                            <Check className="size-3" aria-hidden="true" /> خوش‌قیمت‌ترین
                          </Badge>
                        )}
                      </div>
                      <Button
                        size="sm"
                        className="mt-3 min-h-10 w-full"
                        disabled={product.stock === 0}
                        onClick={() => {
                          addItem(product, 1);
                          toast.success('به سبد خرید اضافه شد', { description: product.name });
                          openCart();
                        }}
                      >
                        <ShoppingBag className="size-4" aria-hidden="true" />
                        {product.stock > 0 ? 'افزودن به سبد' : 'ناموجود'}
                      </Button>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <CompareRow label="قیمت روز">
              {products.map((product) => {
                const price = effectivePrice(product);
                const isBest = lowestInStockPrice !== null && product.stock > 0 && price === lowestInStockPrice;
                return (
                  <td
                    key={product.id}
                    className={cn(
                      'p-4 text-center font-black tabular-nums',
                      isBest ? 'bg-secondary/10 text-secondary' : 'text-foreground'
                    )}
                  >
                    {formatToman(price)}
                  </td>
                );
              })}
            </CompareRow>
            <CompareRow label="وضعیت موجودی">
              {products.map((product) => (
                <td key={product.id} className="p-4 text-center">
                  <Badge variant={product.stock > 0 ? 'stock' : 'muted'}>
                    {product.stock > 0 ? `موجود (${toPersianDigits(product.stock)} عدد)` : 'ناموجود'}
                  </Badge>
                </td>
              ))}
            </CompareRow>
            <CompareRow label="امتیاز کاربران">
              {products.map((product) => (
                <td key={product.id} className="p-4">
                  <div className="flex justify-center">
                    <RatingStars value={product.rating ?? 0} count={product.reviewCount} size="sm" showValue={false} />
                  </div>
                </td>
              ))}
            </CompareRow>
            {visibleSpecLabels.map((label) => {
              const vals = products.map(
                (p) => p.specifications?.find((s) => s.label === label)?.value ?? '—'
              );
              const differs = products.length >= 2 && new Set(vals).size > 1;
              return (
                <CompareRow key={label} label={label} highlight={differs}>
                  {products.map((product, idx) => (
                    <td
                      key={product.id}
                      className={cn(
                        'p-4 text-center leading-7',
                        differs ? 'font-medium text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      {vals[idx]}
                    </td>
                  ))}
                </CompareRow>
              );
            })}
          </tbody>
        </table>
      </div>
      <CompareGuide />
    </div>
  );
}

function CompareGuide() {
  return (
    <section aria-labelledby="compare-guide-title" className="mt-10 rounded-3xl border border-border bg-card p-6 sm:p-8">
      <h2 id="compare-guide-title" className="text-lg font-black text-foreground sm:text-xl">
        راهنمای مقایسه فنی لوازم جانبی و گجت در تکنو خان
      </h2>
      <p className="mt-3 text-sm leading-8 text-muted-foreground">
        ابزار مقایسه تکنو خان به شما امکان می‌دهد تا چهار مدل مختلف از شارژر فست‌شارژ، کابل تایپ‌سی، پاوربانک، هندزفری بلوتوثی، ساعت هوشمند یا هولدر خودرو را هم‌زمان در یک جدول شفاف بررسی کنید. با فعال کردن گزینه «فقط تفاوت‌ها»، ردیف‌های یکسان پنهان می‌شوند تا دقیقاً روی تفاوت توان خروجی، پروتکل‌های شارژ سریع، نوع رابط، ظرفیت باتری و قیمت روز تمرکز کنید.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/70 bg-background p-4">
          <h3 className="text-sm font-bold text-foreground">تشخیص بهترین ارزش خرید</h3>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            بین کالاهای موجود، خوش‌قیمت‌ترین گزینه به‌صورت خودکار نشانه‌گذاری می‌شود تا انتخاب اقتصادی و مطمئن‌تری داشته باشید.
          </p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-background p-4">
          <h3 className="text-sm font-bold text-foreground">مقایسه مشخصات واقعی</h3>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            توان واقعی (وات)، شدت جریان (آمپر)، طول کابل، جنس روکش، استاندارد PD/QC و گارانتی هر مدل کنار هم نمایش داده می‌شود.
          </p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-background p-4">
          <h3 className="text-sm font-bold text-foreground">افزودن مستقیم به سبد خرید</h3>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            پس از جمع‌بندی نهایی، بدون نیاز به بازگشت به صفحات قبلی، مدل برگزیده را مستقیم از همین جدول به سبد خرید اضافه کنید.
          </p>
        </div>
      </div>
    </section>
  );
}

function CompareRow({
  label,
  highlight,
  children,
}: {
  label: string;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tr className={cn('border-b border-border last:border-0', highlight && 'bg-secondary/[0.03]')}>
      <th scope="row" className="sticky start-0 z-10 w-36 bg-card/95 p-4 text-start align-top font-semibold backdrop-blur-sm shadow-[-4px_0_12px_-8px_rgba(0,0,0,0.2)] sm:w-44">
        {label}
      </th>
      {children}
    </tr>
  );
}
