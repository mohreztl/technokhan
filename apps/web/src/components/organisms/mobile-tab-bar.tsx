'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { Home, Search, ShoppingBag, Store, UserRound, type LucideIcon } from 'lucide-react';
import { toPersianDigits } from '@technokhan/shared';
import { isTabBarHidden } from '@/lib/routes';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { useCartCount } from '@/lib/store/cart-store';
import { useUIStore } from '@/lib/store/ui-store';
import { cn } from '@/lib/utils';

type DockTab = 'home' | 'shop' | 'cart' | 'profile' | null;

function resolveActiveDockTab(pathname: string): DockTab {
  if (pathname === '/') return 'home';
  if (
    pathname.startsWith('/shop') ||
    pathname.startsWith('/categor') ||
    pathname.startsWith('/brand') ||
    pathname.startsWith('/compare')
  ) {
    return 'shop';
  }
  if (pathname.startsWith('/cart') || pathname.startsWith('/wishlist')) return 'cart';
  if (
    pathname.startsWith('/profile') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/track')
  ) {
    return 'profile';
  }
  return null;
}

/** Elevated floating glass dock with a signature volt quick-search trigger and spring active pill. */
export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const totalItems = useCartCount();
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);
  const reduced = useReducedMotion();

  if (isTabBarHidden(pathname)) return null;

  const active = resolveActiveDockTab(pathname);
  const indicatorTransition = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.85 };

  return (
    <nav
      aria-label="ناوبری اصلی موبایل"
      className={cn(
        'fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md lg:hidden',
        'rounded-[26px] border border-black/10 bg-[#f6f7f3]/90 text-foreground backdrop-blur-2xl backdrop-saturate-150',
        'shadow-[0_18px_48px_-14px_rgba(9,11,12,0.32),inset_0_1px_0_rgba(255,255,255,0.88)]',
        'dark:border-white/12 dark:bg-[#111516]/88',
        'dark:shadow-[0_22px_52px_-12px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.09)]'
      )}
    >
      {/* Subtle top specular accent line */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-l from-transparent via-secondary/50 to-transparent"
      />

      <div className="grid h-[66px] grid-cols-5 items-center px-1.5">
        <TabLink
          href="/"
          label="خانه"
          icon={Home}
          active={active === 'home'}
          transition={indicatorTransition}
        />
        <TabLink
          href="/shop"
          label="فروشگاه"
          icon={Store}
          active={active === 'shop'}
          transition={indicatorTransition}
        />

        {/* Signature centered quick-search action orb */}
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="جستجو"
            className={cn(
              'group relative -mt-5 flex size-12 flex-col items-center justify-center rounded-2xl transition-transform duration-150 active:scale-92',
              'bg-[#111516] text-[#c8f45a] ring-[3px] ring-[#f6f7f3]/95',
              'shadow-[0_10px_24px_-6px_rgba(9,11,12,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]',
              'dark:bg-[#c8f45a] dark:text-[#090b0c] dark:ring-[#111516]/95',
              'dark:shadow-[0_8px_24px_-4px_rgba(200,244,90,0.45),inset_0_1px_0_rgba(255,255,255,0.6)]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
            )}
          >
            <Search
              className="size-5 transition-transform duration-150 group-hover:scale-105"
              strokeWidth={2.4}
              aria-hidden="true"
            />
          </button>
          <span className="mt-1 text-[10px] font-semibold leading-none text-foreground/75">
            جستجو
          </span>
        </div>

        <TabLink
          href="/cart"
          label="سبد خرید"
          icon={ShoppingBag}
          active={active === 'cart'}
          badge={totalItems}
          transition={indicatorTransition}
        />
        <TabLink
          href="/profile"
          label="پروفایل"
          icon={UserRound}
          active={active === 'profile'}
          transition={indicatorTransition}
        />
      </div>
    </nav>
  );
}

interface TabLinkProps {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number;
  transition: { duration: number } | { type: 'spring'; stiffness: number; damping: number; mass: number };
}

function TabLink({ href, label, icon: Icon, active, badge = 0, transition }: TabLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] px-1 transition-[color,transform] duration-150 active:scale-94',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
        active
          ? 'text-[#090b0c] dark:text-[#c8f45a]'
          : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {active && (
        <motion.span
          layoutId="mobile-tab-active"
          transition={transition}
          aria-hidden="true"
          className={cn(
            'absolute inset-x-1 inset-y-0.5 rounded-[18px]',
            'bg-[#111516]/[0.07] ring-1 ring-[#709800]/25',
            'dark:bg-[#c8f45a]/[0.13] dark:ring-[#c8f45a]/30'
          )}
        >
          <span className="absolute inset-x-4 top-0 h-[2.5px] rounded-full bg-[#709800] dark:bg-[#c8f45a] dark:shadow-[0_0_10px_#c8f45a]" />
        </motion.span>
      )}

      <span className="relative flex size-6 items-center justify-center">
        <Icon
          className="relative size-[21px]"
          strokeWidth={active ? 2.35 : 1.85}
          aria-hidden="true"
        />
        {badge > 0 && (
          <span
            className={cn(
              'absolute -end-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold leading-none tabular-nums',
              'bg-accent text-accent-foreground ring-2 ring-[#f6f7f3] dark:ring-[#111516]'
            )}
          >
            {toPersianDigits(badge > 99 ? '99+' : badge)}
          </span>
        )}
      </span>

      <span
        className={cn(
          'relative truncate text-[11px] leading-none',
          active ? 'font-extrabold' : 'font-medium'
        )}
      >
        {label}
      </span>
    </Link>
  );
}
