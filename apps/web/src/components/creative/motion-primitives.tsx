'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';

export interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/** Smooth scroll-triggered entrance with subtle spring rise; instant under reduced motion. */
export function Reveal({ children, className, delay = 0, y = 18 }: RevealProps) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface SpotlightSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Accent tint of the pointer-following radial halo. */
  tone?: 'volt' | 'neutral';
  children: React.ReactNode;
}

/**
 * Interactive pointer-tracking radial spotlight surface driven purely by CSS custom
 * properties (`--spot-x` / `--spot-y`) so hovering stays 60fps with zero React re-renders.
 */
export function SpotlightSurface({
  tone = 'volt',
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: SpotlightSurfaceProps) {
  const ref = React.useRef<HTMLDivElement>(null);

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el && event.pointerType === 'mouse') {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
      el.dataset.spotActive = 'true';
    }
    onPointerMove?.(event);
  };

  const handleLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (ref.current) {
      delete ref.current.dataset.spotActive;
    }
    onPointerLeave?.(event);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={cn(
        'spotlight-surface relative overflow-hidden',
        tone === 'volt' ? 'spotlight-volt' : 'spotlight-neutral',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface SpecTickerProps {
  items: string[];
  className?: string;
}

/** Kinetic luxury hardware marquee strip with soft gradient edge masks and pause-on-hover. */
export function SpecTicker({ items, className }: SpecTickerProps) {
  if (items.length === 0) return null;
  return (
    <div
      aria-hidden="true"
      className={cn(
        'ticker-mask relative flex overflow-hidden border-y border-border/70 bg-card/70 py-2.5 select-none',
        className
      )}
    >
      <div className="ticker-track flex shrink-0 items-center gap-6 pe-6">
        {items.map((item, idx) => (
          <span
            key={`a-${idx}`}
            className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap text-xs font-extrabold tracking-wide text-muted-foreground"
          >
            <span className="size-1.5 rounded-full bg-secondary shadow-[0_0_8px_hsl(var(--secondary)/0.75)]" />
            <span>{item}</span>
          </span>
        ))}
      </div>
      <div className="ticker-track flex shrink-0 items-center gap-6 pe-6">
        {items.map((item, idx) => (
          <span
            key={`b-${idx}`}
            className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap text-xs font-extrabold tracking-wide text-muted-foreground"
          >
            <span className="size-1.5 rounded-full bg-secondary shadow-[0_0_8px_hsl(var(--secondary)/0.75)]" />
            <span>{item}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
