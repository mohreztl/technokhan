'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Menu, Search, ShoppingBag, UserRound } from 'lucide-react';
import { STORE_CATEGORIES, toPersianDigits } from '@technokhan/shared';
import { useCartCount, useCartStore } from '@/lib/store/cart-store';
import { useWishlistStore } from '@/lib/store/wishlist-store';
import { useUIStore } from '@/lib/store/ui-store';
import { Button } from '@/components/ui/button';
import { ThemeSwitcher } from '@/components/ui/theme-switcher';
import { InstallAppButton } from '@/components/pwa/install-app-button';

const BottomSheet = dynamic(() => import('@/components/ui/bottom-sheet').then((m) => m.BottomSheet), {
  ssr: false,
});

/** Sticky storefront navigation with an accessible mega menu and mobile category sheet. */
export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [menuRendered, setMenuRendered] = React.useState(false);
  const [megaLoaded, setMegaLoaded] = React.useState(false);
  const openCart = useCartStore((state) => state.openCart);
  const totalItems = useCartCount();
  const wishlistCount = useWishlistStore((state) => state.ids.length);
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);
  if (pathname.startsWith('/admin')) return null;

  const openMobileMenu = () => {
    setMenuRendered(true);
    setMenuOpen(true);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/70 bg-background/85 pt-safe backdrop-blur-xl">
      <div className="container-custom flex h-16 items-center gap-3 lg:h-20">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 sm:gap-3" aria-label="تکنو خان، صفحه اصلی">
          <span className="flex size-[40px] items-center justify-center rounded-xl bg-foreground text-lg font-black text-background">T</span>
          <span>
            <span className="block text-base font-black leading-5 sm:text-lg">تکنو خان</span>
            <span className="hidden text-[10px] tracking-wide text-muted-foreground sm:block" dir="ltr">PRECISION TECH</span>
          </span>
        </Link>

        <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="ناوبری اصلی">
          <div
            className="group relative"
            onPointerEnter={() => setMegaLoaded(true)}
            onFocus={() => setMegaLoaded(true)}
          >
            <Link href="/shop" className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-muted">فروشگاه</Link>
            <div className="invisible absolute inset-x-auto start-0 top-full w-[min(78vw,58rem)] translate-y-2 rounded-2xl border border-border bg-popover p-4 opacity-0 shadow-panel transition-[opacity,transform,visibility] group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
              <div className="grid grid-cols-3 gap-3">
                {STORE_CATEGORIES.filter((category) => category.image).map((category) => (
                  <Link key={category.slug} href={`/category/${category.slug}`} className="group/card relative min-h-36 overflow-hidden rounded-xl border border-border bg-muted/40">
                    {megaLoaded && (
                      <Image src={category.image!} alt="" fill sizes="280px" fetchPriority="low" className="object-cover transition-transform duration-300 group-hover/card:scale-105" />
                    )}
                    <span className="absolute inset-0 bg-gradient-to-t from-[#090b0cee] to-transparent" />
                    <span className="absolute inset-x-4 bottom-3 text-sm font-bold text-white">{category.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <Link href="/categories" className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-muted">دسته‌ها</Link>
          <Link href="/brands" className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-muted">برندها</Link>
          <Link href="/compare" className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-muted">مقایسه</Link>
          <Link href="/blog" className="flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold hover:bg-muted">مجله تکنو</Link>
        </nav>

        <div className="ms-auto flex items-center gap-[4px] lg:ms-0">
          <Button size="icon" variant="ghost" className="hidden sm:inline-flex" aria-label="جستجو (Ctrl+K)" onClick={() => setSearchOpen(true)}><Search className="size-5" aria-hidden="true" /></Button>
          <span className="hidden sm:inline-flex"><ThemeSwitcher /></span>
          <InstallAppButton />
          <Button asChild size="icon" variant="ghost" className="hidden sm:inline-flex"><Link href="/profile" aria-label="پنل کاربری"><UserRound className="size-5" aria-hidden="true" /></Link></Button>
          <Button asChild size="icon" variant="ghost" className="relative hidden sm:inline-flex"><Link href="/wishlist" aria-label={`علاقه‌مندی‌ها، ${toPersianDigits(wishlistCount)} مورد`}><Heart className="size-5" aria-hidden="true" />{wishlistCount > 0 && <span className="absolute -top-1 -end-1 flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground tabular-nums">{toPersianDigits(wishlistCount)}</span>}</Link></Button>
          <Button size="icon" variant="ghost" className="relative" aria-label={`سبد خرید، ${toPersianDigits(totalItems)} کالا`} onClick={openCart}><ShoppingBag className="size-5" aria-hidden="true" />{totalItems > 0 && <span className="absolute -top-1 -end-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground tabular-nums">{toPersianDigits(totalItems)}</span>}</Button>
          <Button size="icon" variant="ghost" className="lg:hidden" aria-label="باز کردن دسته‌بندی‌ها" onClick={openMobileMenu}><Menu className="size-5" aria-hidden="true" /></Button>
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
            <Link href="/categories" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground">همه دسته‌بندی‌ها</Link>
            <Link href="/brands" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">برندها</Link>
            {STORE_CATEGORIES.map((category) => <Link key={category.slug} href={`/category/${category.slug}`} onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center rounded-xl bg-muted px-4 font-semibold">{category.name}</Link>)}
            <div className="grid grid-cols-2 gap-2">
              <Link href="/track" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-muted px-3 text-sm font-semibold">پیگیری سفارش</Link>
              <Link href="/compare" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-muted px-3 text-sm font-semibold">مقایسه</Link>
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
