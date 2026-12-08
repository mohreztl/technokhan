'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, History, PackageSearch, Search, X } from 'lucide-react';
import { effectivePrice, formatToman, toPersianDigits } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { useUIStore } from '@/lib/store/ui-store';
import { useSearchState } from '@/lib/hooks/use-search';
import { productsApi } from '@/lib/api/endpoints';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const popular = ['شارژر گن', 'هدفون', 'پاوربانک', 'کابل کنفی', 'کیبورد'];

export function SearchModal() {
  const open = useUIStore((state) => state.searchOpen);
  const setOpen = useUIStore((state) => state.setSearchOpen);
  const [query, setQuery] = React.useState('');
  const [debouncedQuery, setDebouncedQuery] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { recentSearches, addRecentSearch, clearRecentSearches } = useSearchState();
  const trimmedQuery = query.trim();
  const shopHref = `/shop?search=${encodeURIComponent(trimmedQuery)}`;

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['search-modal-products', debouncedQuery],
    queryFn: async () => {
      const result = await productsApi.list({ search: debouncedQuery, limit: 6 });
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
    restoreSearchFocus();
  };

  const navigate = (href: string) => {
    addRecentSearch(query);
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

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) { setQuery(''); restoreSearchFocus(); } }}>
      <DialogContent className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden rounded-none border-0 p-0 open:flex open:flex-col sm:m-auto sm:h-auto sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:rounded-2xl sm:border sm:p-0">
        <DialogHeader className="mb-0 border-b border-border px-4 py-4 pe-16 pt-safe sm:px-6 sm:pt-4">
          <DialogTitle className="text-xl">جستجوی گجت</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">نام محصول، کد کالا، برند یا مشخصه فنی را بنویسید.</DialogDescription>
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
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    close();
                  }
                }}
                placeholder="مثلاً شارژر ۱۰۰ وات"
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
        </search>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-safe sm:px-6" aria-busy={searching}>
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {trimmedQuery && !searching ? `${toPersianDigits(totalResults)} نتیجه برای ${debouncedQuery}` : ''}
          </p>

          {trimmedQuery ? (
            <div className="py-4">
              {searching && results.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground" role="status">در حال جستجو…</p>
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
                    {results.map((product) => {
                      const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
                      const productHref = `/product/${encodeURIComponent(product.slug ?? product.id)}`;
                      return (
                        <li key={product.id}>
                          <Link
                            href={productHref}
                            onClick={(event) => go(event, productHref)}
                            className="flex min-h-20 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-muted focus-visible:bg-muted"
                          >
                            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-[#e3e6e2]">
                              <Image src={product.images[0] ?? media?.src ?? '/images/placeholder-product.webp'} alt="" fill sizes="64px" className="object-cover" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold">{product.name}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                                <span>{formatToman(effectivePrice(product))}</span>
                                {product.sku && <span className="font-mono text-[11px]" dir="ltr">#{product.sku}</span>}
                              </span>
                            </span>
                            {product.brand && <Badge variant="outline" size="sm" className="hidden shrink-0 sm:inline-flex">{product.brand}</Badge>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <Link href={shopHref} onClick={(event) => go(event, shopHref)} className="mb-4 mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                    مشاهده همه نتایج <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <div className="py-10 text-center">
                  <PackageSearch className="mx-auto mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-semibold">نتیجه‌ای پیدا نشد</p>
                  <p className="mt-2 text-xs leading-6 text-muted-foreground">عبارت کوتاه‌تری امتحان کنید یا از پیشنهادهای زیر شروع کنید.</p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => chooseTerm('شارژر')}>شارژر</Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => chooseTerm('Anker')}>Anker</Button>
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
                    {recentSearches.map((term) => <button key={term} type="button" onClick={() => chooseTerm(term)} className="min-h-11 rounded-full border border-border px-4 text-sm hover:bg-muted">{term}</button>)}
                  </div>
                </section>
              )}
              <section aria-labelledby="popular-searches-title">
                <h3 id="popular-searches-title" className="mb-3 text-xs font-semibold text-muted-foreground">جستجوهای پیشنهادی</h3>
                <div className="flex flex-wrap gap-2">
                  {popular.map((term) => <button key={term} type="button" onClick={() => chooseTerm(term)} className="min-h-11 rounded-full border border-border px-4 text-sm hover:bg-muted">{term}</button>)}
                </div>
              </section>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
