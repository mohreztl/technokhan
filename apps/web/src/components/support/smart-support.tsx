'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { isDetailRoute, isTabBarHidden } from '@/lib/routes';
import { useCartCount } from '@/lib/store/cart-store';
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
  const [dialogRendered, setDialogRendered] = React.useState(false);

  React.useEffect(() => {
    if (open) setDialogRendered(true);
  }, [open]);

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
          'fixed left-3 z-40 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#151a1b]/95 text-white shadow-panel backdrop-blur-md transition-[transform,bottom] duration-200 hover:-translate-y-0.5 sm:left-6 sm:h-12 sm:w-auto sm:gap-2 sm:px-4 sm:text-sm sm:font-bold',
          bottomOffsetClass
        )}
      >
        <Sparkles className="size-4 shrink-0 text-[#c8f45a]" aria-hidden="true" />
        <span className="hidden sm:inline">پشتیبانی هوشمند</span>
      </button>

      {dialogRendered && <SmartSupportDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
