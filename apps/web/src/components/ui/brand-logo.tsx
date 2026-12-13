import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BrandMarkProps extends React.SVGProps<SVGSVGElement> {
  /** Optional accessible title when rendered standalone without adjacent text. */
  title?: string;
}

/**
 * TechnoKhan geometric vector logomark ("TK Precision Interlock"):
 * 45-degree CNC-chamfered Titanium `T` interlocked with an Electric Volt `K`
 * fast-charge chevron inside an Obsidian squircle.
 */
export function BrandMark({ className, title, ...props }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn('size-10 shrink-0 select-none', className)}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      <rect width="100" height="100" rx="24" fill="#111516" />
      <rect x="1.5" y="1.5" width="97" height="97" rx="22.5" stroke="#283032" strokeWidth="1.5" />
      <polygon points="15,20 65,20 51,34 44,34 44,80 30,80 30,34 15,34" fill="#F3F5EE" />
      <polygon points="71.5,20 86.5,20 61.5,47.5 86.5,80 69.5,80 48.5,52.5 48.5,44.5" fill="#C8F45A" />
    </svg>
  );
}

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  /** Secondary caption beneath the Persian logotype; pass `false` to hide. */
  subtitle?: string | false;
  /** Force dark-surface text colors (e.g. inside always-dark hero/login panels). */
  tone?: 'adaptive' | 'on-dark';
  className?: string;
  markClassName?: string;
}

const SIZE_STYLES = {
  sm: {
    mark: 'size-9',
    title: 'text-sm sm:text-base leading-5',
    subtitle: 'text-[10px]',
  },
  md: {
    mark: 'size-[42px]',
    title: 'text-base sm:text-lg leading-5',
    subtitle: 'text-[10px]',
  },
  lg: {
    mark: 'size-12',
    title: 'text-xl leading-6',
    subtitle: 'text-[11px]',
  },
} as const;

/** Bilingual TechnoKhan brand lockup (TK Precision Mark + تکنو خان + Latin descriptor). */
export function BrandLogo({
  size = 'md',
  subtitle = 'PRECISION TECH',
  tone = 'adaptive',
  className,
  markClassName,
}: BrandLogoProps) {
  const styles = SIZE_STYLES[size];
  const onDark = tone === 'on-dark';

  return (
    <span className={cn('inline-flex items-center gap-2.5 sm:gap-3', className)}>
      <BrandMark className={cn(styles.mark, 'shadow-xs transition-transform duration-200 group-hover/logo:scale-[1.03]', markClassName)} />
      <span className="min-w-0">
        <span
          className={cn(
            'block font-black tracking-tight',
            styles.title,
            onDark ? 'text-[#F3F5EE]' : 'text-foreground'
          )}
        >
          تکنو{' '}
          <span className={onDark ? 'text-[#C8F45A]' : 'text-secondary'}>خان</span>
        </span>
        {subtitle ? (
          <span
            dir="ltr"
            className={cn(
              'mt-0.5 hidden font-bold tracking-[0.18em] sm:block',
              styles.subtitle,
              onDark ? 'text-[#AEB6B8]' : 'text-muted-foreground'
            )}
          >
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}
