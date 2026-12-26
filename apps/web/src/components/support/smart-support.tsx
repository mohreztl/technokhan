'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { isDetailRoute, isTabBarHidden } from '@/lib/routes';
import { useCartCount } from '@/lib/store/cart-store';
import { useCompareStore } from '@/lib/store/compare-store';
import { useUIStore } from '@/lib/store/ui-store';
import { cn } from '@/lib/utils';

const loadDialog = () => import('./smart-support-dialog');

const SmartSupportDialog = dynamic(
  () => loadDialog().then((module) => module.SmartSupportDialog),
  { ssr: false }
);

export function SmartSupport() {
  const pathname = usePathname() ?? '/';
  const open = useUIStore((state) => state.supportOpen);
  const setOpen = useUIStore((state) => state.setSupportOpen);
  const cartCount = useCartCount();
  const compareCount = useCompareStore((state) => state.ids.length);
  const [dialogRendered, setDialogRendered] = React.useState(false);

  React.useEffect(() => {
    if (open) setDialogRendered(true);
  }, [open]);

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

  const toggle = () => {
    setDialogRendered(true);
    setOpen(!open);
  };

  return (
    <>
      <button
        type="button"
        aria-label={open ? 'بستن پشتیبانی هوشمند' : 'باز کردن پشتیبانی هوشمند'}
        aria-expanded={open}
        onPointerEnter={() => void loadDialog()}
        onFocus={() => void loadDialog()}
        onClick={toggle}
        className={cn(
          'group fixed left-3 z-40 flex size-12 cursor-pointer items-center justify-center rounded-full border border-[#c8f45a]/35 bg-[#121718]/95 text-white shadow-[0_14px_34px_-8px_rgba(9,11,12,0.72),0_0_22px_-8px_rgba(200,244,90,0.35)] backdrop-blur-xl transition-[transform,bottom,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#c8f45a]/75 hover:shadow-[0_18px_40px_-8px_rgba(9,11,12,0.8),0_0_28px_-4px_rgba(200,244,90,0.5)] active:scale-95 sm:left-6 sm:h-12 sm:w-auto sm:gap-2.5 sm:px-4 sm:text-sm sm:font-bold',
          bottomOffsetClass
        )}
      >
        <span
          aria-hidden="true"
          className="animate-orbital-pulse pointer-events-none absolute -inset-1 -z-10 rounded-full bg-[#c8f45a]/25 blur-md"
        />
        <span className="relative flex size-6 items-center justify-center rounded-full bg-[#c8f45a]/15">
          <Sparkles className="size-3.5 shrink-0 text-[#c8f45a] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" aria-hidden="true" />
        </span>
        <span className="hidden sm:inline">پشتیبانی هوشمند</span>
      </button>

      {dialogRendered && <SmartSupportDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
