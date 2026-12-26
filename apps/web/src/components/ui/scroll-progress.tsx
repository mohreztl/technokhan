import { cn } from '@/lib/utils';

export function ScrollProgress({ className, color }: { className?: string; color?: string }) {
  return (
    <div className={cn('scroll-progress pointer-events-none fixed inset-x-0 top-0 z-60 h-[3px]', className)} aria-hidden="true">
      <div
        className={cn(
          'scroll-progress-bar h-full origin-right shadow-[0_0_12px_rgba(200,244,90,0.65)]',
          color ?? 'bg-gradient-to-l from-[#709800] via-[#c8f45a] to-[#d9ff6e]'
        )}
      />
    </div>
  );
}
