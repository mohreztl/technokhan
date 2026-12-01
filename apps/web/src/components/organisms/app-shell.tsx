'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { useUIStore } from '@/lib/store/ui-store';
import { CartDrawer } from '@/components/organisms/cart-drawer';
import { MobileTabBar } from '@/components/organisms/mobile-tab-bar';
import { Toaster } from '@/components/ui/toaster';
import { DemoBanner } from '@/components/organisms/demo-banner';
import { PwaStatusBanner } from '@/components/pwa/pwa-status-banner';
import { LoginSheet } from '@/components/auth/login-sheet';
import { NotificationSheet, NotificationSync } from '@/components/organisms/notification-center';
import { SmartSupport } from '@/components/support/smart-support';

const SearchModal = dynamic(() => import('./search-modal').then((module) => module.SearchModal), {
  ssr: false,
  loading: () => (
    <div role="dialog" aria-modal="true" aria-label="جستجوی گجت" className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur-sm">
      <p role="status" className="rounded-2xl border border-border bg-popover px-6 py-4 text-sm font-semibold text-popover-foreground shadow-panel">در حال بارگذاری جستجو…</p>
    </div>
  ),
});

/** Global overlays, mobile navigation, search, cart and account feedback. */
export function AppShell() {
  return (
    <>
      <MobileTabBar />
      <CartDrawer />
      <DeferredSearchModal />
      <LoginSheet />
      <NotificationSync />
      <NotificationSheet />
      <SmartSupport />
      <PwaStatusBanner />
      <DemoBanner />
      <Toaster />
    </>
  );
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
