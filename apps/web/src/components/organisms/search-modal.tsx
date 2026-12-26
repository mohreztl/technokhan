'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Flame, History, PackageSearch, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { effectivePrice, formatToman, toPersianDigits } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { useCartStore } from '@/lib/store/cart-store';
import { useUIStore } from '@/lib/store/ui-store';
import { useSearchState } from '@/lib/hooks/use-search-state';
import { productsApi } from '@/lib/api/endpoints';
import { handleImageError } from '@/lib/image-fallback';
import { userEvents } from '@/lib/services/analytics';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const popular = [
  'شارژر ۴۵ وات سامسونگ',
  'آداپتور ۲۰ وات آیفون',
  'کابل دوسر تایپ‌سی',
  'شارژر فندکی',
  'قاب مگ‌سیف',
  'ایرپاد',
  'مبدل OTG',
];

const QUICK_SHORTCUTS = [
  { label: 'شارژر دیواری', href: '/category/cables-chargers?inStock=true' },
  { label: 'کابل شارژ', href: '/category/phone-cables?inStock=true' },
  { label: 'هندزفری و ایرپاد', href: '/category/airpods?inStock=true' },
  { label: 'پاوربانک', href: '/category/powerbank?inStock=true' },
  { label: 'سامسونگ', href: '/brand/samsung' },
  { label: 'الدینیو', href: '/brand/ldnio' },
] as const;

export function SearchModal() {
  const open = useUIStore((state) => state.searchOpen);
  const setOpen = useUIStore((state) => state.setSearchOpen);
  const addItem = useCartStore((state) => state.addItem);
  const [query, setQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const [inStockOnly, setInStockOnly] = React.useState(true);
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { recentSearches, addRecentSearch, clearRecentSearches } = useSearchState();
  const trimmedQuery = query.trim();
  const shopHref = `/shop?search=${encodeURIComponent(trimmedQuery)}${inStockOnly ? '&inStock=true' : ''}`;

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setHighlightedIndex(-1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['search-modal-products', debouncedQuery, inStockOnly],
    queryFn: async () => {
      const result = await productsApi.list({
        search: debouncedQuery,
        inStock: inStockOnly ? true : undefined,
        limit: 6,
      });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    enabled: open && debouncedQuery.length > 0,
    staleTime: 30_000,
  });
  const results = data?.data ?? [];
  const totalResults = data?.pagination?.total ?? results.length;
  const searching = trimmedQuery.length > 0 && (trimmedQuery !== debouncedQuery || isFetching);

  React.useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const restoreSearchFocus = () => {
    window.requestAnimationFrame(() => {
      const triggers = document.querySelectorAll<HTMLButtonElement>('button[aria-label="جستجو (Ctrl+K)"], button[aria-label="جستجو"]');
      const target = [...triggers].find((element) => element.getBoundingClientRect().width > 0);
      target?.focus({ preventScroll: true });
    });
  };

  const close = () => {
    setOpen(false);
    setQuery('');
    setHighlightedIndex(-1);
    restoreSearchFocus();
  };

  const navigate = (href: string) => {
    addRecentSearch(query);
    if (query.trim()) userEvents.search(query.trim());
    close();
    router.push(href);
  };

  const go = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };

  const chooseTerm = (term: string) => {
    setQuery(term);
    window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && highlightedIndex >= 0 && results[highlightedIndex]) {
      event.preventDefault();
      const target = results[highlightedIndex]!;
      navigate(`/product/${encodeURIComponent(target.slug ?? target.id)}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setQuery(''); setHighlightedIndex(-1); restoreSearchFocus(); } }}>
      <DialogContent className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden rounded-none border-0 p-0 open:flex open:flex-col sm:m-auto sm:h-auto sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:rounded-2xl sm:border sm:p-0">
        <DialogHeader className="mb-0 border-b border-border px-4 py-4 pe-16 pt-safe sm:px-6 sm:pt-4">
          <DialogTitle className="text-xl">جستجوی سریع در تکنو خان</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">نام محصول، کد کالا (SKU)، برند یا توان (مثل ۴۵ وات) را بنویسید.</DialogDescription>
        </DialogHeader>

        <search aria-label="جستجوی محصولات" className="border-b border-border/60 px-4 py-4 sm:px-6">
          <form
            action="/shop"
            method="GET"
            className="flex items-start gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!query.trim()) {
                setQuery('');
                inputRef.current?.focus({ preventScroll: true });
                return;
              }
              navigate(shopHref);
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Input
                ref={inputRef}
                autoFocus
                type="search"
                name="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="مثلاً شارژر ۴۵ وات سامسونگ، کابل تایپ‌سی یا کد کالا..."
                startIcon={<Search />}
                label={<span className="sr-only">عبارت جستجو</span>}
                enterKeyHint="search"
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={100}
                data-native-clear="off"
                className="h-12 rounded-2xl pe-12"
                containerClassName="w-full"
              />
              {query && (
                <button
                  type="button"
                  aria-label="پاک کردن عبارت جستجو"
                  className="absolute inset-e-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <Button type="submit" className="shrink-0 px-4" aria-label="جستجو در فروشگاه">
              <Search className="size-4" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">جستجو</span>
            </Button>
          </form>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-pressed={inStockOnly}
              onClick={() => setInStockOnly((v) => !v)}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                inStockOnly
                  ? 'border-secondary bg-secondary/15 text-foreground'
                  : 'border-border text-muted-foreground hover:border-secondary/60'
              )}
            >
              <Check className={cn('size-3.5', inStockOnly ? 'text-secondary opacity-100' : 'opacity-40')} aria-hidden="true" />
              فقط کالاهای موجود
            </button>
            <Link
              href="/shop?inStock=true"
              onClick={(event) => go(event, '/shop?inStock=true')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
            >
              <Flame className="size-3.5" aria-hidden="true" />
              همه آماده ارسال‌ها
            </Link>
          </div>
        </search>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-safe sm:px-6" aria-busy={searching}>
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {trimmedQuery && !searching ? `${toPersianDigits(totalResults)} نتیجه برای ${debouncedQuery}` : ''}
          </p>

          {trimmedQuery ? (
            <div className="py-4">
              {searching && results.length === 0 ? (
                <div className="space-y-2 py-2" role="status" aria-label="در حال جستجو">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 rounded-xl p-2">
                      <Skeleton className="size-16 shrink-0 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3.5 w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : isError ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-semibold">جستجو انجام نشد</p>
                  <p className="mt-2 text-xs leading-6 text-muted-foreground">{error instanceof Error ? error.message : 'اتصال را بررسی و دوباره تلاش کنید.'}</p>
                  <Button type="button" variant="outline" size="sm" className="mt-5" onClick={() => { void refetch(); }}>تلاش دوباره</Button>
                </div>
              ) : results.length > 0 ? (
                <>
                  <p className="mb-3 text-xs text-muted-foreground">
                    {toPersianDigits(totalResults)} نتیجه برای «{debouncedQuery}»{totalResults > results.length ? `؛ ${toPersianDigits(results.length)} مورد نخست` : ''}
                  </p>
                  <ul className="space-y-1">
                    {results.map((product, index) => {
                      const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
                      const productHref = `/product/${encodeURIComponent(product.slug ?? product.id)}`;
                      const isActive = index === highlightedIndex;
                      return (
                        <li key={product.id} className="flex items-center gap-2">
                          <Link
                            href={productHref}
                            onClick={(event) => go(event, productHref)}
                            onMouseEnter={() => setHighlightedIndex(index)}
                            className={cn(
                              'flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted focus-visible:bg-muted',
                              isActive && 'bg-muted ring-1 ring-secondary/40'
                            )}
                          >
                            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-border/50 bg-white">
                              <Image
                                src={product.images[0] ?? media?.src ?? '/images/placeholder-product.webp'}
                                alt=""
                                fill
                                sizes="64px"
                                onError={handleImageError}
                                className="object-contain p-1"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold">{product.name}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                                <span className="font-bold text-foreground">{formatToman(effectivePrice(product))}</span>
                                <Badge variant={product.stock > 0 ? 'stock' : 'muted'} size="sm">
                                  {product.stock > 0 ? 'موجود' : 'ناموجود'}
                                </Badge>
                                {product.sku && <span className="font-mono text-[11px]" dir="ltr">#{product.sku}</span>}
                              </span>
                            </span>
                            {product.brand && <Badge variant="outline" size="sm" className="hidden shrink-0 sm:inline-flex">{product.brand}</Badge>}
                          </Link>
                          {product.stock > 0 && (
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="outline"
                              className="shrink-0"
                              aria-label={`افزودن ${product.name} به سبد خرید`}
                              onClick={() => {
                                addItem(product, 1);
                                toast.success('به سبد خرید اضافه شد', { description: product.name });
                              }}
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <Link href={shopHref} onClick={(event) => go(event, shopHref)} className="mb-4 mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                    مشاهده همه نتایج ({toPersianDigits(totalResults)}) <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <div className="py-10 text-center">
                  <PackageSearch className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-semibold">
                    {inStockOnly ? 'کالای موجودی با این عبارت پیدا نشد' : 'نتیجه‌ای پیدا نشد'}
                  </p>
                  <p className="mt-2 text-xs leading-6 text-muted-foreground">
                    {inStockOnly
                      ? 'می‌توانید فیلتر «فقط موجود» را بردارید یا عبارت کوتاه‌تری امتحان کنید.'
                      : 'عبارت کوتاه‌تری امتحان کنید یا یکی از جستجوهای پرطرفدار را انتخاب کنید.'}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {inStockOnly && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => setInStockOnly(false)}>
                        جستجو در همه کالاها (حتی ناموجود)
                      </Button>
                    )}
                    <Button type="button" variant="outline" size="sm" onClick={() => chooseTerm('شارژر')}>شارژر</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => chooseTerm('سامسونگ')}>سامسونگ</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => chooseTerm('الدینیو')}>الدینیو</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => chooseTerm('')}>پاک کردن عبارت</Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6 py-5">
              {recentSearches.length > 0 && (
                <section aria-labelledby="recent-searches-title">
                  <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
                    <h3 id="recent-searches-title" className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><History className="size-4" aria-hidden="true" />جستجوهای اخیر</h3>
                    <button type="button" className="min-h-11 rounded-lg px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground" onClick={clearRecentSearches}>پاک کردن همه</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => <button key={term} type="button" onClick={() => chooseTerm(term)} className="min-h-10 rounded-full border border-border px-4 text-xs font-semibold hover:border-secondary/60 hover:bg-muted sm:text-sm">{term}</button>)}
                  </div>
                </section>
              )}
              <section aria-labelledby="quick-shortcuts-title">
                <h3 id="quick-shortcuts-title" className="mb-3 text-xs font-semibold text-muted-foreground">دسترسی سریع به دسته‌ها و برندها</h3>
                <div className="flex flex-wrap gap-2">
                  {QUICK_SHORTCUTS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(event) => go(event, item.href)}
                      className="inline-flex min-h-9 items-center rounded-xl border border-secondary/35 bg-secondary/[0.07] px-3 text-xs font-bold text-foreground transition-colors hover:border-secondary"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </section>
              <section aria-labelledby="popular-searches-title">
                <h3 id="popular-searches-title" className="mb-3 text-xs font-semibold text-muted-foreground">جستجوهای پرطرفدار</h3>
                <div className="flex flex-wrap gap-2">
                  {popular.map((term) => <button key={term} type="button" onClick={() => chooseTerm(term)} className="min-h-10 rounded-full border border-border px-4 text-xs font-semibold hover:border-secondary/60 hover:bg-muted sm:text-sm">{term}</button>)}
                </div>
              </section>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
