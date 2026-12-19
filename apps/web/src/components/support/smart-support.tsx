'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Sparkles } from 'lucide-react';
import { useUIStore } from '@/lib/store/ui-store';

const loadDialog = () => import('./smart-support-dialog');

const SmartSupportDialog = dynamic(
  () => loadDialog().then((module) => module.SmartSupportDialog),
  { ssr: false }
);

export function SmartSupport() {
  const open = useUIStore((state) => state.supportOpen);
  const setOpen = useUIStore((state) => state.setSupportOpen);
  const [dialogRendered, setDialogRendered] = React.useState(false);

  React.useEffect(() => {
    if (open) setDialogRendered(true);
  }, [open]);

  const toggle = () => {
    setDialogRendered(true);
    setOpen(!open);
  };

  return (
    <>
      <button
        type="button"
        aria-label={open ? 'بستن پشتیبانی هوشمند' : 'باز کردن پشتیبانی هوشمند'}
        aria-expanded={open}
        onPointerEnter={() => void loadDialog()}
        onFocus={() => void loadDialog()}
        onClick={toggle}
        className="fixed bottom-24 left-3 z-40 flex min-h-12 cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#151a1b] px-4 text-sm font-bold text-white shadow-panel transition-transform hover:-translate-y-0.5 sm:left-6 lg:bottom-6"
      >
        <Sparkles className="size-4 text-[#c8f45a]" aria-hidden="true" />
        <span className="hidden sm:inline">پشتیبانی هوشمند</span>
        <span className="sm:hidden">پشتیبانی</span>
      </button>

      {dialogRendered && <SmartSupportDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
