'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ShoppingBag, Store, UserRound } from 'lucide-react';
import { toPersianDigits } from '@technokhan/shared';
import { isTabBarHidden } from '@/lib/routes';
import { useCartCount } from '@/lib/store/cart-store';
import { useUIStore } from '@/lib/store/ui-store';
import { cn } from '@/lib/utils';

/** Native-app-style mobile navigation for the five primary storefront destinations. */
export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const totalItems = useCartCount();
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);
  if (isTabBarHidden(pathname)) return null;

  return (
    <nav
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 grid min-h-16 grid-cols-5 items-center gap-1 rounded-2xl border border-border/80 bg-background/90 px-1.5 py-1 shadow-panel backdrop-blur-xl lg:hidden"
      aria-label="ناوبری اصلی موبایل"
    >
      <TabLink href="/" label="خانه" icon={Home} active={pathname === '/'} />
      <TabLink
        href="/shop"
        label="فروشگاه"
        icon={Store}
        active={pathname.startsWith('/shop') || pathname.startsWith('/category') || pathname.startsWith('/brand')}
      />
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-muted-foreground transition-transform active:scale-95"
        aria-label="جستجو"
      >
        <Search className="size-5" aria-hidden="true" />
        <span className="text-[10px] font-medium">جستجو</span>
      </button>
      <TabLink
        href="/cart"
        label="سبد خرید"
        icon={ShoppingBag}
        active={pathname.startsWith('/cart')}
        badge={totalItems}
      />
      <TabLink
        href="/profile"
        label="پروفایل"
        icon={UserRound}
        active={pathname.startsWith('/profile') || pathname.startsWith('/orders')}
      />
    </nav>
  );
}

interface TabLinkProps {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  badge?: number;
}

function TabLink({ href, label, icon: Icon, active, badge = 0 }: TabLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl transition-transform active:scale-95',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      <span className="text-[10px] font-medium">{label}</span>
      {badge > 0 && (
        <span className="absolute -top-1 end-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground tabular-nums">
          {toPersianDigits(badge > 99 ? '99+' : badge)}
        </span>
      )}
    </Link>
  );
}
