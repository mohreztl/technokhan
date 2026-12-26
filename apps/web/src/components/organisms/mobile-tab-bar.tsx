'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, Search, ShoppingBag, Store, UserRound, type LucideIcon } from 'lucide-react';
import { toPersianDigits } from '@technokhan/shared';
import { isTabBarHidden } from '@/lib/routes';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { useCartCount } from '@/lib/store/cart-store';
import { useWishlistStore } from '@/lib/store/wishlist-store';
import { useUIStore } from '@/lib/store/ui-store';
import { CART_BUMP_EVENT } from '@/components/creative/fly-to-cart';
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
  if (pathname.startsWith('/cart')) return 'cart';
  if (
    pathname.startsWith('/profile') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/track') ||
    pathname.startsWith('/wishlist')
  ) {
    return 'profile';
  }
  return null;
}

/**
 * Sculpted floating obsidian-glass mobile dock with a curved center cradle,
 * luminous Volt orbital quick-search trigger, spring-sliding active pill,
 * and live animated cart & wishlist indicators.
 */
export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const totalItems = useCartCount();
  const wishlistCount = useWishlistStore((state) => state.ids.length);
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);
  const reduced = useReducedMotion();

  if (isTabBarHidden(pathname)) return null;

  const active = resolveActiveDockTab(pathname);
  const spring = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 32, mass: 0.75 };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      {/* Soft ambient floor fade so scrolling content glides cleanly beneath the dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-background via-background/70 to-transparent"
      />

      <nav
        aria-label="ناوبری اصلی موبایل"
        className="pointer-events-auto relative mx-auto max-w-[420px]"
      >
        {/* Outer specular rim & sculpted obsidian-glass capsule */}
        <div
          className={cn(
            'relative rounded-[28px] p-[1px]',
            'bg-gradient-to-b from-black/15 via-black/8 to-black/18',
            'shadow-[0_20px_50px_-14px_rgba(9,11,12,0.38),0_4px_14px_-4px_rgba(9,11,12,0.16)]',
            'dark:from-white/18 dark:via-[#c8f45a]/16 dark:to-white/6',
            'dark:shadow-[0_24px_56px_-10px_rgba(0,0,0,0.88),0_0_28px_-12px_rgba(200,244,90,0.22)]'
          )}
        >
          <div
            className={cn(
              'relative overflow-visible rounded-[27px] backdrop-blur-2xl backdrop-saturate-150',
              'bg-[#f7f8f4]/92 text-foreground',
              'shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]',
              'dark:bg-[#0d1112]/92 dark:text-[#f3f5ee]',
              'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
            )}
          >
            {/* Top luminous volt hairline shimmer */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 top-0 h-[1.5px] rounded-full bg-gradient-to-l from-transparent via-[#709800]/65 to-transparent dark:via-[#c8f45a]/75"
            />

            {/* Sculpted recessed cradle notch directly under the center search orb */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute left-1/2 top-0 h-5 w-[78px] -translate-x-1/2 rounded-b-[28px]',
                'bg-gradient-to-b from-black/[0.05] to-transparent',
                'dark:from-[#c8f45a]/[0.08] dark:to-transparent'
              )}
            />

            <div className="relative grid h-[68px] grid-cols-5 items-center px-1.5">
              <TabLink
                href="/"
                label="خانه"
                icon={Home}
                active={active === 'home'}
                spring={spring}
                reduced={reduced}
              />
              <TabLink
                href="/shop"
                label="فروشگاه"
                icon={Store}
                active={active === 'shop'}
                spring={spring}
                reduced={reduced}
              />

              {/* Signature Floating Volt Orbital Search Hub */}
              <div className="relative flex flex-col items-center justify-center">
                {/* Ambient radial halo behind the orb */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-7 left-1/2 size-16 -translate-x-1/2 rounded-full bg-[#c8f45a]/25 blur-xl dark:bg-[#c8f45a]/30"
                />

                <motion.button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="جستجوی سریع محصولات"
                  whileTap={reduced ? undefined : { scale: 0.9 }}
                  transition={spring}
                  className={cn(
                    'group relative -mt-7 flex size-[54px] items-center justify-center rounded-[20px] transition-shadow duration-200',
                    'bg-gradient-to-br from-[#1b2224] via-[#111516] to-[#090b0c] text-[#c8f45a]',
                    'ring-[4px] ring-[#f7f8f4] shadow-[0_14px_28px_-6px_rgba(9,11,12,0.58),inset_0_1px_0_rgba(255,255,255,0.22)]',
                    'dark:bg-gradient-to-br dark:from-[#d9ff6e] dark:via-[#c8f45a] dark:to-[#9fd128] dark:text-[#090b0c]',
                    'dark:ring-[#0d1112] dark:shadow-[0_12px_30px_-4px_rgba(200,244,90,0.52),inset_0_1px_1px_rgba(255,255,255,0.75)]',
                    'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring'
                  )}
                >
                  {/* Subtle precision inner bezel ring */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[3px] rounded-[16px] border border-[#c8f45a]/30 dark:border-black/15"
                  />
                  <Search
                    className="relative size-[22px] transition-transform duration-200 group-hover:scale-110"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  />
                </motion.button>

                <span className="mt-1.5 text-[10px] font-extrabold leading-none tracking-tight text-foreground/85 dark:text-[#c8f45a]/90">
                  جستجو
                </span>
              </div>

              <TabLink
                href="/cart"
                label="سبد خرید"
                icon={ShoppingBag}
                active={active === 'cart'}
                badge={totalItems}
                accentPulse={totalItems > 0}
                cartTarget="mobile"
                spring={spring}
                reduced={reduced}
              />
              <TabLink
                href="/profile"
                label="پروفایل"
                icon={UserRound}
                active={active === 'profile'}
                dot={wishlistCount > 0 && active !== 'profile'}
                spring={spring}
                reduced={reduced}
              />
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}

interface TabLinkProps {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  badge?: number;
  accentPulse?: boolean;
  dot?: boolean;
  cartTarget?: 'mobile';
  reduced: boolean;
  spring: { duration: number } | { type: 'spring'; stiffness: number; damping: number; mass: number };
}

function TabLink({
  href,
  label,
  icon: Icon,
  active,
  badge = 0,
  accentPulse = false,
  dot = false,
  cartTarget,
  reduced,
  spring,
}: TabLinkProps) {
  const linkRef = React.useRef<HTMLAnchorElement>(null);
  const [bumping, setBumping] = React.useState(false);

  React.useEffect(() => {
    const el = linkRef.current;
    if (!el || !cartTarget) return;
    let timer: number | undefined;
    const onBump = () => {
      setBumping(false);
      window.requestAnimationFrame(() => {
        setBumping(true);
        timer = window.setTimeout(() => setBumping(false), 450);
      });
    };
    el.addEventListener(CART_BUMP_EVENT, onBump);
    return () => {
      el.removeEventListener(CART_BUMP_EVENT, onBump);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [cartTarget]);

  return (
    <Link
      ref={linkRef}
      href={href}
      data-cart-target={cartTarget}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] px-1 transition-colors duration-150 active:scale-[0.93]',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
        active
          ? 'text-[#090b0c] dark:text-[#c8f45a]'
          : 'text-muted-foreground hover:text-foreground',
        bumping && 'animate-cart-bump'
      )}
    >
      {active && (
        <motion.span
          layoutId="mobile-tab-active"
          transition={spring}
          aria-hidden="true"
          className={cn(
            'absolute inset-x-1 inset-y-0.5 rounded-[20px]',
            'bg-gradient-to-b from-[#111516]/[0.09] to-[#111516]/[0.04] ring-1 ring-[#527a00]/25',
            'dark:from-[#c8f45a]/[0.18] dark:to-[#c8f45a]/[0.06] dark:ring-[#c8f45a]/35'
          )}
        >
          {/* Glowing micro-beam indicator at bottom edge of active pill */}
          <span className="absolute inset-x-4 bottom-0 h-[2.5px] rounded-full bg-[#527a00] dark:bg-[#c8f45a] dark:shadow-[0_0_10px_#c8f45a]" />
        </motion.span>
      )}

      <motion.span
        animate={reduced ? undefined : { y: active ? -1.5 : 0, scale: active ? 1.08 : 1 }}
        transition={spring}
        className="relative flex size-6 items-center justify-center"
      >
        <Icon
          className="relative size-[21px]"
          strokeWidth={active ? 2.4 : 1.85}
          aria-hidden="true"
        />

        {/* Animated live cart count badge */}
        <AnimatePresence mode="popLayout">
          {badge > 0 && (
            <motion.span
              key={badge}
              initial={reduced ? undefined : { scale: 0.55, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? undefined : { scale: 0.55, opacity: 0 }}
              transition={spring}
              className={cn(
                'absolute -end-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black leading-none tabular-nums',
                'bg-accent text-accent-foreground ring-2 ring-[#f7f8f4] dark:ring-[#0d1112]',
                accentPulse && 'shadow-[0_0_10px_rgba(214,51,15,0.55)]'
              )}
            >
              {toPersianDigits(badge > 99 ? '99+' : badge)}
            </motion.span>
          )}
        </AnimatePresence>

        {/* Subtle wishlist presence dot */}
        {dot && badge === 0 && (
          <span
            aria-hidden="true"
            className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-secondary ring-2 ring-[#f7f8f4] dark:bg-[#c8f45a] dark:ring-[#0d1112]"
          />
        )}
      </motion.span>

      <span
        className={cn(
          'relative truncate text-[10.5px] leading-none',
          active ? 'font-black' : 'font-semibold'
        )}
      >
        {label}
      </span>
    </Link>
  );
}
