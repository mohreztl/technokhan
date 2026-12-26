'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import { isDetailRoute, isTabBarHidden } from '@/lib/routes';
import { useCartCount } from '@/lib/store/cart-store';
import { useCompareStore } from '@/lib/store/compare-store';
import { cn } from '@/lib/utils';

const RING_RADIUS = 19;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Accessible floating back-to-top button with a live circular SVG scroll-progress ring. */
export function ScrollToTop() {
  const pathname = usePathname() ?? '/';
  const cartCount = useCartCount();
  const compareCount = useCompareStore((state) => state.ids.length);
  const [progress, setProgress] = React.useState(0);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    let rafId: number | null = null;
    const sync = () => {
      rafId = null;
      const y = window.scrollY;
      setVisible(y > 420);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, y / maxScroll)));
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (pathname.startsWith('/admin') || pathname.startsWith('/checkout')) return null;

  const isDetail = isDetailRoute(pathname);
  const tabHidden = isTabBarHidden(pathname);
  const hasCartStickyBar = pathname.startsWith('/cart') && cartCount > 0;
  const hasCompareTray =
    compareCount > 0 &&
    !pathname.startsWith('/compare') &&
    !pathname.startsWith('/cart') &&
    !pathname.startsWith('/login');

  const bottomOffsetClass = hasCompareTray
    ? isDetail
      ? 'bottom-[calc(10.25rem_+_env(safe-area-inset-bottom))] lg:bottom-[5.5rem]'
      : 'bottom-[calc(10.25rem_+_env(safe-area-inset-bottom))] lg:bottom-6'
    : tabHidden
      ? isDetail
        ? 'bottom-[calc(6.25rem_+_env(safe-area-inset-bottom))] lg:bottom-[5.5rem]'
        : 'bottom-[max(1rem,env(safe-area-inset-bottom))] lg:bottom-6'
      : hasCartStickyBar
        ? 'bottom-[calc(11.75rem_+_env(safe-area-inset-bottom))] lg:bottom-6'
        : 'bottom-[calc(6.6rem_+_env(safe-area-inset-bottom))] lg:bottom-6';

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <button
      type="button"
      aria-label="بازگشت به بالای صفحه"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={cn(
        'group fixed right-3 z-30 flex size-12 items-center justify-center rounded-full bg-card/90 text-foreground shadow-panel backdrop-blur-xl transition-[opacity,transform,bottom] duration-300 hover:-translate-y-0.5 hover:text-secondary active:scale-95 sm:right-6',
        bottomOffsetClass,
        visible ? 'scale-100 translate-y-0 opacity-100' : 'pointer-events-none scale-90 translate-y-3 opacity-0'
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 44 44"
        className="pointer-events-none absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          className="text-border/80"
        />
        <circle
          cx="22"
          cy="22"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          className="text-secondary transition-[stroke-dashoffset] duration-75"
        />
      </svg>
      <ArrowUp className="relative size-4 transition-transform duration-200 group-hover:-translate-y-0.5" aria-hidden="true" />
    </button>
  );
}
