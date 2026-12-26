'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { isDemoMode } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';
import { useCartStore } from '@/lib/store/cart-store';
import { useUIStore } from '@/lib/store/ui-store';
import { MobileTabBar } from '@/components/organisms/mobile-tab-bar';
import { Toaster } from '@/components/ui/toaster';
import { PwaStatusBanner } from '@/components/pwa/pwa-status-banner';
import { SmartSupport } from '@/components/support/smart-support';
import { ScrollToTop } from '@/components/ui/scroll-to-top';
import { CompareTray } from '@/components/organisms/compare-tray';

const SearchModal = dynamic(() => import('./search-modal').then((module) => module.SearchModal), {
  ssr: false,
  loading: () => (
    <div role="dialog" aria-modal="true" aria-label="جستجوی گجت" className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <p role="status" className="rounded-2xl border border-border bg-popover px-6 py-4 text-sm font-semibold text-popover-foreground shadow-panel">در حال بارگذاری جستجو…</p>
    </div>
  ),
});

const CartDrawer = dynamic(() => import('./cart-drawer').then((module) => module.CartDrawer), {
  ssr: false,
});

const LoginSheet = dynamic(() => import('@/components/auth/login-sheet').then((module) => module.LoginSheet), {
  ssr: false,
});

const NotificationSheet = dynamic(
  () => import('./notification-center').then((module) => module.NotificationSheet),
  { ssr: false }
);

const NotificationSync = dynamic(
  () => import('./notification-center').then((module) => module.NotificationSync),
  { ssr: false }
);

const DemoBanner = dynamic(() => import('./demo-banner').then((module) => module.DemoBanner), {
  ssr: false,
});

const FlyToCartLayer = dynamic(
  () => import('@/components/creative/fly-to-cart').then((module) => module.FlyToCartLayer),
  { ssr: false }
);

/** Global overlays, mobile navigation, search, cart and account feedback. */
export function AppShell() {
  return (
    <>
      <MobileTabBar />
      <FlyToCartLayer />
      <DeferredCartDrawer />
      <DeferredSearchModal />
      <DeferredLoginSheet />
      <DeferredNotificationCenter />
      <SmartSupport />
      <ScrollToTop />
      <CompareTray />
      <PwaStatusBanner />
      <DeferredDemoBanner />
      <Toaster />
    </>
  );
}

function useLatchedFlag(active: boolean): boolean {
  const [latched, setLatched] = React.useState(active);
  React.useEffect(() => {
    if (active) setLatched(true);
  }, [active]);
  return latched || active;
}

function DeferredCartDrawer() {
  const isOpen = useCartStore((state) => state.isOpen);
  const shouldRender = useLatchedFlag(isOpen);
  return shouldRender ? <CartDrawer /> : null;
}

function DeferredLoginSheet() {
  const open = useUIStore((state) => state.loginSheetOpen);
  const shouldRender = useLatchedFlag(open);
  return shouldRender ? <LoginSheet /> : null;
}

function DeferredNotificationCenter() {
  const isAuthenticated = useAuthStore((state) => state.status === 'authenticated');
  const notificationsOpen = useUIStore((state) => state.notificationsOpen);
  const shouldRenderSheet = useLatchedFlag(notificationsOpen);

  return (
    <>
      {isAuthenticated && <NotificationSync />}
      {shouldRenderSheet && <NotificationSheet />}
    </>
  );
}

function DeferredDemoBanner() {
  const demoActive = useUIStore((state) => state.demoActive);
  const setDemoActive = useUIStore((state) => state.setDemoActive);

  React.useEffect(() => {
    try {
      if (window.sessionStorage.getItem('technokhan_demo_active') === '1') {
        setDemoActive(true);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [setDemoActive]);

  const shouldRender = useLatchedFlag(demoActive || isDemoMode());
  return shouldRender ? <DemoBanner /> : null;
}

function DeferredSearchModal() {
  const searchOpen = useUIStore((state) => state.searchOpen);
  const setSearchOpen = useUIStore((state) => state.setSearchOpen);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(!useUIStore.getState().searchOpen);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen]);

  return searchOpen ? <SearchModal /> : null;
}
