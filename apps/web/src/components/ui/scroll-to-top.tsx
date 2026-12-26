'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import { isDetailRoute, isTabBarHidden } from '@/lib/routes';
import { useCartCount } from '@/lib/store/cart-store';
import { cn } from '@/lib/utils';

/** Accessible floating back-to-top button appearing smoothly on deep scroll without overlapping support or mobile nav. */
export function ScrollToTop() {
  const pathname = usePathname() ?? '/';
  const cartCount = useCartCount();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 520);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname.startsWith('/admin') || pathname.startsWith('/checkout')) return null;

  const isDetail = isDetailRoute(pathname);
  const tabHidden = isTabBarHidden(pathname);
  const hasCartStickyBar = pathname.startsWith('/cart') && cartCount > 0;

  const bottomOffsetClass = tabHidden
    ? isDetail
      ? 'bottom-[calc(6.25rem_+_env(safe-area-inset-bottom))] lg:bottom-6'
      : 'bottom-[max(1rem,env(safe-area-inset-bottom))] lg:bottom-6'
    : hasCartStickyBar
      ? 'bottom-[calc(11.75rem_+_env(safe-area-inset-bottom))] lg:bottom-6'
      : 'bottom-[calc(6.6rem_+_env(safe-area-inset-bottom))] lg:bottom-6';

  return (
    <button
      type="button"
      aria-label="بازگشت به بالای صفحه"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={cn(
        'fixed right-3 z-30 flex size-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-panel backdrop-blur-md transition-[opacity,transform,bottom] duration-200 hover:border-secondary hover:text-secondary sm:right-6',
        bottomOffsetClass,
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      )}
    >
      <ArrowUp className="size-4" aria-hidden="true" />
    </button>
  );
}
