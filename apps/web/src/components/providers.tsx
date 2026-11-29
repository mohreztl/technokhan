'use client';

import { useEffect } from 'react';
import { ThemeProvider as NextThemesProvider, useTheme as useNextTheme } from 'next-themes';
import { MotionConfig } from 'framer-motion';
import { SerwistProvider } from '@serwist/next/react';
import { QueryProvider } from '@/lib/providers/query-provider';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { StoreHydrator } from '@/lib/store/hydration';
import { AppShell } from '@/components/organisms/app-shell';

export const BRAND_COLORS = {
  graphite: '#111315',
  volt: '#C8F45A',
  graphiteRgb: '17, 19, 21',
  voltRgb: '200, 244, 90',
} as const;

/** Theme hook with brand colors attached (kept for existing consumers). */
export const useTheme = () => {
  const nextTheme = useNextTheme();
  return { ...nextTheme, brandColors: BRAND_COLORS };
};

/** @deprecated brand colors are static; use BRAND_COLORS */
export const useBrandColors = () => ({ colors: BRAND_COLORS });

function DevelopmentServiceWorkerCleanup() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const unregister = async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));
      } catch (error) {
        console.warn('Development service-worker cleanup failed', error);
      }
    };
    void unregister();
  }, []);
  return null;
}

/**
 * Global providers. Children render on the server too — persisted stores
 * hydrate after mount via <StoreHydrator/>, so there is no loading gate.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/sw.js"
      // Production-only registration; development also unregisters older workers to avoid stale documents.
      disable={process.env.NODE_ENV === 'development'}
      reloadOnOnline={false}
    >
      {process.env.NODE_ENV === 'development' && <DevelopmentServiceWorkerCleanup />}
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        themes={['light', 'dark']}
        disableTransitionOnChange
      >
        <QueryProvider>
          <MotionConfig reducedMotion="user">
            <StoreHydrator />
            <ErrorBoundary>
              {children}
              <AppShell />
            </ErrorBoundary>
          </MotionConfig>
        </QueryProvider>
      </NextThemesProvider>
    </SerwistProvider>
  );
}
