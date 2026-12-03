'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Download, PlusSquare, Share, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { INITIAL_INSTALL_STATE, installAppReducer } from './install-app-state';

const BottomSheet = dynamic(() => import('@/components/ui/bottom-sheet').then((m) => m.BottomSheet), {
  ssr: false,
});

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallCapableNavigator extends Navigator {
  install?: () => Promise<void>;
  standalone?: boolean;
}

export interface InstallAppButtonProps {
  variant?: 'icon' | 'menu-item';
  onAction?: () => void;
}

function detectIosInstallable(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iphone|ipad|ipod/i.test(ua);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as InstallCapableNavigator).standalone === true;
  return isIos && !standalone;
}

export function InstallAppButton({ variant = 'icon', onAction }: InstallAppButtonProps) {
  const [state, dispatch] = React.useReducer(installAppReducer, INITIAL_INSTALL_STATE);
  const [iosAvailable, setIosAvailable] = React.useState(false);
  const [iosSheetOpen, setIosSheetOpen] = React.useState(false);
  const [iosSheetRendered, setIosSheetRendered] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const deferredPrompt = React.useRef<BeforeInstallPromptEvent | null>(null);

  const restoreFocus = () => {
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>('button[aria-label^="سبد خرید"]')?.focus({ preventScroll: true });
    });
  };

  React.useEffect(() => {
    const installNavigator = navigator as InstallCapableNavigator;
    if (typeof installNavigator.install === 'function') dispatch({ type: 'prompt-available' });
    if (detectIosInstallable()) setIosAvailable(true);

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      deferredPrompt.current = event as BeforeInstallPromptEvent;
      setMessage('');
      dispatch({ type: 'prompt-available' });
    };
    const handleInstalled = () => {
      deferredPrompt.current = null;
      setIosAvailable(false);
      dispatch({ type: 'installed' });
      setMessage('تکنو خان روی دستگاه شما نصب شد.');
      toast.success('تکنو خان روی دستگاه شما نصب شد');
      restoreFocus();
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (iosAvailable && !state.visible) {
      setIosSheetRendered(true);
      setIosSheetOpen(true);
      return;
    }
    if (state.busy) return;
    dispatch({ type: 'prompt-started' });
    setMessage('');

    try {
      const installNavigator = navigator as InstallCapableNavigator;
      if (typeof installNavigator.install === 'function') {
        await installNavigator.install();
        dispatch({ type: 'installed' });
        setMessage('تکنو خان روی دستگاه شما نصب شد.');
        toast.success('تکنو خان روی دستگاه شما نصب شد');
        restoreFocus();
        onAction?.();
        return;
      }

      const promptEvent = deferredPrompt.current;
      if (!promptEvent) {
        dispatch({ type: 'error' });
        return;
      }
      deferredPrompt.current = null;
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      dispatch({ type: outcome === 'accepted' ? 'accepted' : 'dismissed' });
      if (outcome === 'accepted') {
        setMessage('درخواست نصب تکنو خان تأیید شد.');
        toast.success('درخواست نصب تکنو خان تأیید شد');
      } else {
        setMessage('نصب لغو شد؛ پیشنهاد بعدی دوباره در دسترس خواهد بود.');
      }
      restoreFocus();
      onAction?.();
    } catch (error) {
      dispatch({ type: 'error' });
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMessage('نصب لغو شد؛ هر زمان آماده بودید دوباره تلاش کنید.');
        return;
      }
      setMessage('نصب شروع نشد؛ اتصال و تنظیمات مرورگر را بررسی کنید.');
      toast.error('نصب تکنو خان شروع نشد');
    }
  };

  const canShow = state.visible || iosAvailable;

  return (
    <>
      {canShow && variant === 'icon' && (
        <Button
          size="icon"
          variant="ghost"
          className="h-[44px] w-[44px]"
          aria-label="نصب اپلیکیشن تکنو خان"
          aria-disabled={state.busy || undefined}
          aria-busy={state.busy || undefined}
          title="نصب اپلیکیشن"
          onClick={install}
        >
          <Download className="size-5" aria-hidden="true" />
        </Button>
      )}
      {canShow && variant === 'menu-item' && (
        <button
          type="button"
          onClick={install}
          disabled={state.busy}
          className="flex min-h-12 w-full items-center justify-between rounded-xl border border-secondary/35 bg-secondary/10 px-4 font-semibold text-foreground transition-colors hover:bg-secondary/15"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="size-5 text-secondary" aria-hidden="true" />
            نصب اپلیکیشن تکنو خان
          </span>
          <Download className="size-4 text-secondary" aria-hidden="true" />
        </button>
      )}
      {iosSheetRendered && (
        <BottomSheet
          open={iosSheetOpen}
          onOpenChange={setIosSheetOpen}
          title="نصب تکنو خان در آیفون و آیپد"
          description="برای دسترسی سریع و تمام‌صفحه، وب‌اپلیکیشن را به صفحه اصلی اضافه کنید"
        >
          <ol className="space-y-3 py-3 text-sm">
            <li className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                <Share className="size-4" aria-hidden="true" />
              </span>
              <span>۱. در نوار پایین مرورگر سافاری روی دکمه اشتراک‌گذاری (Share) بزنید.</span>
            </li>
            <li className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                <PlusSquare className="size-4" aria-hidden="true" />
              </span>
              <span>۲. گزینه «Add to Home Screen» را از فهرست انتخاب کنید.</span>
            </li>
            <li className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                <Download className="size-4" aria-hidden="true" />
              </span>
              <span>۳. دکمه «Add» را لمس کنید تا آیکون تکنو خان ساخته شود.</span>
            </li>
          </ol>
        </BottomSheet>
      )}
      <span className="sr-only" role="status" aria-live="polite">{message}</span>
    </>
  );
}
