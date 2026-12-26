'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, GitCompareArrows, Trash2 } from 'lucide-react';
import { toPersianDigits } from '@technokhan/shared';
import { COMPARE_LIMIT, useCompare } from '@/lib/store/compare-store';
import { isDetailRoute } from '@/lib/routes';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Floating sticky comparison tray surfaced whenever the shopper has 1–4 items queued
 * for side-by-side comparison on storefront catalog/product routes.
 */
export function CompareTray() {
  const pathname = usePathname() ?? '/';
  const compare = useCompare();

  if (
    compare.count === 0 ||
    pathname.startsWith('/compare') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/login')
  ) {
    return null;
  }

  const isDetail = isDetailRoute(pathname);

  return (
    <div
      role="region"
      aria-label="سینی مقایسه محصولات"
      className={cn(
        'fixed inset-x-3 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] z-35 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-secondary/45 bg-card/95 px-3.5 py-2.5 shadow-panel backdrop-blur-xl lg:inset-x-auto lg:left-1/2 lg:w-[min(28rem,calc(100vw-24rem))] lg:-translate-x-1/2',
        isDetail ? 'lg:bottom-[5.5rem]' : 'lg:bottom-6'
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
          <GitCompareArrows className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-black text-foreground">
            {toPersianDigits(compare.count)} از {toPersianDigits(COMPARE_LIMIT)} کالا در لیست مقایسه
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {compare.count < 2 ? 'حداقل ۱ کالای دیگر اضافه کنید' : 'آماده مقایسه فنی و قیمت'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button asChild size="sm" className="h-9 gap-1.5 px-3 text-xs font-black">
          <Link href="/compare" rel="nofollow">
            مقایسه
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="پاک کردن لیست مقایسه"
          onClick={compare.clear}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
