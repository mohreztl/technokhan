'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Storefront render error:', error);
  }, [error]);

  return (
    <div className="container-custom flex min-h-[65dvh] flex-col items-center justify-center py-14 text-center">
      <span className="flex size-20 items-center justify-center rounded-3xl border border-destructive/30 bg-destructive/10">
        <AlertTriangle className="size-9 text-destructive" aria-hidden="true" />
      </span>
      <p className="mt-5 text-xs font-bold tracking-[0.2em] text-destructive">خطای غیرمنتظره</p>
      <h1 className="mt-2 text-balance text-2xl font-black sm:text-3xl">
        در نمایش این بخش مشکلی پیش آمد
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
        ممکن است اختلال موقتی در شبکه رخ داده باشد. با زدن دکمه تلاش مجدد، صفحه بدون از دست رفتن سبد خرید بازخوانی می‌شود.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={() => reset()}>
          <RotateCcw className="size-4" aria-hidden="true" />
          تلاش مجدد
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/">
            <Home className="size-4" aria-hidden="true" />
            صفحه اصلی
          </Link>
        </Button>
      </div>
    </div>
  );
}
