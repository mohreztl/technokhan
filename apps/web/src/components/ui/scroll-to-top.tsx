'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Accessible floating back-to-top button appearing smoothly on deep scroll without overlapping support or mobile nav. */
export function ScrollToTop() {
  const pathname = usePathname() ?? '/';
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 520);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname.startsWith('/admin')) return null;

  return (
    <button
      type="button"
      aria-label="بازگشت به بالای صفحه"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className={cn(
        'fixed bottom-24 right-3 z-30 flex size-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-panel backdrop-blur-md transition-[opacity,transform] duration-200 hover:border-secondary hover:text-secondary sm:right-6 lg:bottom-6',
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
      )}
    >
      <ArrowUp className="size-4" aria-hidden="true" />
    </button>
  );
}
