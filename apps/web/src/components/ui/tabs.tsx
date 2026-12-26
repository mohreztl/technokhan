'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface TabsContextType {
  activeTab: string;
  setActiveTab: (value: string) => void;
  baseId: string;
}

const TabsContext = React.createContext<TabsContextType | undefined>(undefined);

interface TabsProps {
  defaultValue: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
  className?: string;
}

/** Controlled or uncontrolled tabs with linked tab/panel ids (zero framer-motion weight). */
export function Tabs({ defaultValue, value, onValueChange, children, className }: TabsProps) {
  const baseId = React.useId();
  const [internal, setInternal] = React.useState(value ?? defaultValue);
  const activeTab = value ?? internal;
  const setActiveTab = React.useCallback((next: string) => { setInternal(next); onValueChange?.(next); }, [onValueChange]);
  const ctx = React.useMemo(() => ({ activeTab, setActiveTab, baseId }), [activeTab, setActiveTab, baseId]);
  return <TabsContext.Provider value={ctx}><div className={cn('w-full', className)}>{children}</div></TabsContext.Provider>;
}

/** Scrollable tablist with roving keyboard focus in both reading directions. */
export function TabsList({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'));
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0 || tabs.length === 0) return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + direction + tabs.length) % tabs.length;
    tabs[nextIndex]?.focus();
    tabs[nextIndex]?.click();
  };

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={cn('hide-scrollbar -mx-4 flex items-center gap-1 overflow-x-auto overflow-y-hidden px-4 py-1.5 touch-pan-x overscroll-x-contain sm:mx-0 sm:px-0', className)}>
      <div className="inline-flex min-w-full items-center gap-1 rounded-xl border border-border/60 bg-muted p-1 text-muted-foreground sm:min-w-0">{children}</div>
    </div>
  );
}

interface TabsTriggerProps { value: string; children: React.ReactNode; className?: string; disabled?: boolean }

export function TabsTrigger({ value, children, className, disabled }: TabsTriggerProps) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabsTrigger must be used within Tabs');
  const { activeTab, setActiveTab, baseId } = context;
  const isActive = activeTab === value;
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={isActive}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={isActive ? 0 : -1}
      disabled={disabled}
      onClick={() => setActiveTab(value)}
      className={cn(
        'relative inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-semibold transition-[color,background-color,border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50',
        isActive
          ? 'border-secondary/35 bg-background text-foreground shadow-control'
          : 'border-transparent hover:text-foreground',
        className
      )}
    >
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </button>
  );
}

interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
  /** Keeps inactive panels mounted in DOM for SSR/SEO visibility when needed. */
  keepMounted?: boolean;
}

export function TabsContent({ value, children, className, keepMounted }: TabsContentProps) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error('TabsContent must be used within Tabs');
  const { activeTab, baseId } = context;
  const isActive = activeTab === value;
  if (!isActive && !keepMounted) return null;
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
      hidden={!isActive}
      className={cn('mt-4 animate-[slide-up_220ms_cubic-bezier(0.22,1,0.36,1)]', className)}
    >
      {children}
    </div>
  );
}
