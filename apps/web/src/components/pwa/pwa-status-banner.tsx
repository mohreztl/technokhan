'use client';

import * as React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';

/**
 * Monitors browser connectivity and Service Worker updates so mobile/PWA users
 * get immediate feedback when offline or when a fresh app version activates.
 */
export function PwaStatusBanner() {
  const [status, setStatus] = React.useState<'online' | 'offline' | 'reconnected'>('online');
  const hadController = React.useRef(false);
  const wasOffline = React.useRef(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!navigator.onLine) {
      wasOffline.current = true;
      setStatus('offline');
    }

    let timer: number | undefined;
    const onOffline = () => {
      window.clearTimeout(timer);
      wasOffline.current = true;
      setStatus('offline');
    };
    const onOnline = () => {
      if (!wasOffline.current) return;
      wasOffline.current = false;
      setStatus('reconnected');
      timer = window.setTimeout(() => setStatus('online'), 3000);
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    let onControllerChange: (() => void) | undefined;
    if ('serviceWorker' in navigator) {
      hadController.current = Boolean(navigator.serviceWorker.controller);
      onControllerChange = () => {
        if (!hadController.current) {
          hadController.current = true;
          return;
        }
        toast.info('نسخه جدید تکنو خان آماده است', {
          action: {
            label: 'بارگذاری مجدد',
            onClick: () => window.location.reload(),
          },
        });
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      if (onControllerChange && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, []);

  return (
    <AnimatePresence>
      {status !== 'online' && (
        <motion.div
          key={status}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="pointer-events-none fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-45 flex justify-center lg:top-[calc(5.25rem+env(safe-area-inset-top))]"
        >
          <div
            className={
              status === 'offline'
                ? 'flex items-center gap-2 rounded-full border border-warning/40 bg-background/95 px-4 py-2 text-xs font-semibold text-foreground shadow-panel backdrop-blur-xl'
                : 'flex items-center gap-2 rounded-full border border-success/40 bg-background/95 px-4 py-2 text-xs font-semibold text-success shadow-panel backdrop-blur-xl'
            }
          >
            {status === 'offline' ? (
              <>
                <WifiOff className="size-3.5 text-warning" aria-hidden="true" />
                <span>اتصال اینترنت قطع شد · صفحات ذخیره‌شده در دسترس‌اند</span>
              </>
            ) : (
              <>
                <Wifi className="size-3.5 text-success" aria-hidden="true" />
                <span>اتصال اینترنت برقرار شد</span>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
