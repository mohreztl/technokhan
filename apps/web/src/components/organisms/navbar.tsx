'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Flame, Heart, Menu, Search, ShoppingBag, UserRound } from 'lucide-react';
import { STORE_CATEGORIES, toPersianDigits } from '@technokhan/shared';
import { useCartCount, useCartStore } from '@/lib/store/cart-store';
import { useCompareStore } from '@/lib/store/compare-store';
import { useWishlistStore } from '@/lib/store/wishlist-store';
import { useUIStore } from '@/lib/store/ui-store';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ThemeSwitcher } from '@/components/ui/theme-switcher';
import { InstallAppButton } from '@/components/pwa/install-app-button';
import { NotificationBell } from '@/components/organisms/notification-center';
import { CART_BUMP_EVENT } from '@/components/creative/fly-to-cart';
import { cn } from '@/lib/utils';

const BottomSheet = dynamic(() => import('@/components/ui/bottom-sheet').then((m) => m.BottomSheet), {
  ssr: false,
});

const MEGA_FEATURED_SLUGS = [
  'cables-chargers',
  'phone-cables',
  'headphones',
  'powerbank',
  'smartwatch',
  'gaming',
] as const;

/** Sticky storefront navigation with an inline search trigger, viewport-safe mega menu and mobile category sheet. */
export function Navbar() {
  const pathname = usePathname() ?? '/';
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [menuRendered, setMenuRendered] = React.useState(false);
  const [megaLoaded, setMegaLoaded] = React.useState(false);
  const [megaOpen, setMegaOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [cartBumping, setCartBumping] = React.useState(false);
  const cartButtonRef = React.useRef<HTMLButtonElement>(null);
  const openCart = useCartStore((state) => state.openCart);
  const totalItems = useCartCount();
  const wishlistCount = useWishlistStore((state) => state.ids.length);
  const compareCount = useCompareStore((state) => state.ids.length);
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);

  // Close the desktop mega-menu whenever the route changes or Escape is pressed.
  React.useEffect(() => {
    setMegaOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!megaOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMegaOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [megaOpen]);

  // Subtle depth elevation and Volt bottom hairline once the user scrolls past the fold top.
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Physical spring bump whenever a flying product lands on the desktop cart button.
  React.useEffect(() => {
    const el = cartButtonRef.current;
    if (!el) return;
    let timer: number | undefined;
    const onBump = () => {
      setCartBumping(false);
      window.requestAnimationFrame(() => {
        setCartBumping(true);
        timer = window.setTimeout(() => setCartBumping(false), 450);
      });
    };
    el.addEventListener(CART_BUMP_EVENT, onBump);
    return () => {
      el.removeEventListener(CART_BUMP_EVENT, onBump);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  if (pathname.startsWith('/admin')) return null;

  const megaFeatured = MEGA_FEATURED_SLUGS.map((slug) =>
    STORE_CATEGORIES.find((c) => c.slug === slug)
  ).filter((c): c is (typeof STORE_CATEGORIES)[number] => Boolean(c && c.image));

  const openMobileMenu = () => {
    setMenuRendered(true);
    setMenuOpen(true);
  };

  const navLinkClass = (active: boolean) =>
    cn(
      'flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors',
      active ? 'bg-secondary/15 text-secondary' : 'text-foreground hover:bg-muted'
    );

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 border-b pt-safe transition-[background-color,box-shadow,border-color] duration-300 backdrop-blur-2xl backdrop-saturate-150',
        scrolled
          ? 'border-border/90 bg-background/92 shadow-[0_12px_36px_-18px_rgba(9,11,12,0.35)]'
          : 'border-border/60 bg-background/80'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-16 bottom-0 h-px bg-gradient-to-l from-transparent via-secondary/60 to-transparent transition-opacity duration-300',
          scrolled ? 'opacity-100' : 'opacity-0'
        )}
      />
      <div className="container-custom flex h-16 items-center gap-2.5 lg:h-20 lg:gap-4">
        <Link href="/" className="group/logo flex shrink-0 items-center" aria-label="تکنو خان، صفحه اصلی">
          <BrandLogo size="md" subtitle="PRECISION TECH" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="ناوبری اصلی">
          <div
            className="relative"
            onPointerEnter={() => {
              setMegaLoaded(true);
              setMegaOpen(true);
            }}
            onPointerLeave={() => setMegaOpen(false)}
            onFocus={() => {
              setMegaLoaded(true);
              setMegaOpen(true);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setMegaOpen(false);
              }
            }}
          >
            <Link
              href="/shop"
              aria-current={pathname.startsWith('/shop') ? 'page' : undefined}
              className={navLinkClass(pathname.startsWith('/shop'))}
            >
              فروشگاه
            </Link>
            <div
              className={cn(
                'absolute inset-x-auto start-0 top-full w-[min(86vw,64rem)] rounded-2xl border border-border bg-popover p-5 shadow-panel transition-[opacity,transform,visibility]',
                megaOpen ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-2 opacity-0 pointer-events-none'
              )}
              onClick={() => setMegaOpen(false)}
            >
              <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
                <div>
                  <p className="mb-3 text-xs font-bold text-muted-foreground">دسته‌های پربازدید</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {megaFeatured.map((category) => (
                      <Link
                        key={category.slug}
                        href={`/category/${category.slug}`}
                        className="group/card relative min-h-28 overflow-hidden rounded-xl border border-border bg-muted/40"
                      >
                        {megaLoaded && (
                          <Image
                            src={category.image!}
                            alt={`دسته‌بندی ${category.name}`}
                            fill
                            sizes="220px"
                            fetchPriority="low"
                            className="object-cover transition-transform duration-300 group-hover/card:scale-105"
                          />
                        )}
                        <span className="absolute inset-0 bg-gradient-to-t from-[#090b0cf0] via-[#090b0c40] to-transparent" />
                        <span className="absolute inset-x-3 bottom-2.5 text-xs font-bold leading-5 text-white">
                          {category.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between border-s border-border ps-5">
                  <div>
                    <p className="mb-3 text-xs font-bold text-muted-foreground">همه ۲۰ دسته‌بندی تخصصی</p>
                    <div className="grid grid-cols-2 gap-1">
                      {STORE_CATEGORIES.map((category) => (
                        <Link
                          key={category.slug}
                          href={`/category/${category.slug}`}
                          className="truncate rounded-lg px-2 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted hover:text-secondary"
                        >
                          {category.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <Link
                      href="/shop?inStock=true"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-secondary/15 px-3 py-2 text-xs font-bold text-secondary hover:bg-secondary/25"
                    >
                      <Flame className="size-3.5" aria-hidden="true" />
                      کالاهای موجود و آماده ارسال
                    </Link>
                    <Link
                      href="/categories"
                      className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-foreground"
                    >
                      همه دسته‌ها
                      <ArrowLeft className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Link
            href="/categories"
            aria-current={pathname.startsWith('/categor') ? 'page' : undefined}
            className={navLinkClass(pathname.startsWith('/categor'))}
          >
            دسته‌ها
          </Link>
          <Link
            href="/brands"
            aria-current={pathname.startsWith('/brand') ? 'page' : undefined}
            className={navLinkClass(pathname.startsWith('/brand'))}
          >
            برندها
          </Link>
          <Link
            href="/compare"
            rel="nofollow"
            aria-current={pathname.startsWith('/compare') ? 'page' : undefined}
            className={navLinkClass(pathname.startsWith('/compare'))}
          >
            <span>مقایسه</span>
            {compareCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-secondary text-[10px] font-bold text-secondary-foreground tabular-nums">
                {toPersianDigits(compareCount)}
              </span>
            )}
          </Link>
          <Link
            href="/blog"
            aria-current={pathname.startsWith('/blog') ? 'page' : undefined}
            className={navLinkClass(pathname.startsWith('/blog'))}
          >
            مجله تکنو
          </Link>
        </nav>

        {/* Inline desktop search trigger pill */}
        <button
          type="button"
          aria-label="جستجو (Ctrl+K)"
          onClick={() => setSearchOpen(true)}
          className="ms-auto hidden h-10 max-w-xs flex-1 items-center gap-2 rounded-xl border border-border/80 bg-muted/50 px-3 text-xs text-muted-foreground transition-colors hover:border-secondary/60 hover:bg-muted lg:flex"
        >
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">جستجوی شارژر، کابل، ایرپاد...</span>
          <kbd className="ms-auto hidden rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground xl:inline" dir="ltr">
            Ctrl+K
          </kbd>
        </button>

        <div className="ms-auto flex items-center gap-[4px] lg:ms-0">
          <Button
            size="icon"
            variant="ghost"
            className="lg:hidden"
            aria-label="جستجو (Ctrl+K)"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="size-5" aria-hidden="true" />
          </Button>
          <span className="hidden sm:inline-flex"><ThemeSwitcher /></span>
          <InstallAppButton />
          <NotificationBell className="hidden sm:inline-flex" />
          <Button asChild size="icon" variant="ghost" className="hidden sm:inline-flex">
            <Link href="/profile" rel="nofollow" aria-label="پنل کاربری">
              <UserRound className="size-5" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="icon" variant="ghost" className="relative hidden sm:inline-flex">
            <Link href="/wishlist" rel="nofollow" aria-label={`علاقه‌مندی‌ها، ${toPersianDigits(wishlistCount)} مورد`}>
              <Heart className="size-5" aria-hidden="true" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -end-1 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground tabular-nums">
                  {toPersianDigits(wishlistCount)}
                </span>
              )}
            </Link>
          </Button>
          <Button
            ref={cartButtonRef}
            size="icon"
            variant="ghost"
            className={cn('relative', cartBumping && 'animate-cart-bump text-secondary')}
            data-cart-target="desktop"
            aria-label={`سبد خرید، ${toPersianDigits(totalItems)} کالا`}
            onClick={openCart}
          >
            <ShoppingBag className="size-5" aria-hidden="true" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -end-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground tabular-nums">
                {toPersianDigits(totalItems)}
              </span>
            )}
          </Button>
          <Button size="icon" variant="ghost" className="lg:hidden" aria-label="باز کردن دسته‌بندی‌ها" onClick={openMobileMenu}>
            <Menu className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {menuRendered && (
        <BottomSheet open={menuOpen} onOpenChange={setMenuOpen} title="منوی تکنو خان" description="دسترسی سریع به دسته‌بندی‌ها، پیگیری و تنظیمات">
          <nav className="grid gap-2 py-3" aria-label="دسته‌بندی موبایل">
            <InstallAppButton variant="menu-item" onAction={() => setMenuOpen(false)} />
            <div className="flex min-h-12 items-center justify-between rounded-xl border border-border/70 bg-muted/40 px-4">
              <span className="text-sm font-semibold">ظاهر برنامه</span>
              <ThemeSwitcher />
            </div>
            <Link href="/shop?inStock=true" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-between rounded-xl bg-secondary px-4 font-bold text-secondary-foreground">
              <span className="flex items-center gap-2"><Flame className="size-4" aria-hidden="true" />کالاهای موجود و آماده ارسال</span>
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/categories" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground">همه دسته‌بندی‌ها</Link>
            <Link href="/brands" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">برندها</Link>
            {STORE_CATEGORIES.map((category) => (
              <Link key={category.slug} href={`/category/${category.slug}`} onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 text-sm font-semibold">
                {category.name}
              </Link>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <Link href="/track" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-muted px-3 text-sm font-semibold">پیگیری سفارش</Link>
              <Link href="/compare" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-muted px-3 text-sm font-semibold">
                <span>مقایسه</span>
                {compareCount > 0 && (
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-secondary-foreground">
                    {toPersianDigits(compareCount)}
                  </span>
                )}
              </Link>
            </div>
            <Link href="/blog" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">مجله تکنو</Link>
            <Link href="/wishlist" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">علاقه‌مندی‌ها</Link>
            <Link href="/profile" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">پنل کاربری</Link>
          </nav>
        </BottomSheet>
      )}
    </header>
  );
}
