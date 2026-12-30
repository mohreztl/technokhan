'use client';

import * as React from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand, ZoomIn } from 'lucide-react';
import { toPersianDigits, type Product, type ProductColor } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { handleImageError } from '@/lib/image-fallback';

export interface ProductGalleryProps {
  product: Product;
  color?: ProductColor;
}

/** Product image gallery with desktop cursor-tracking zoom loupe, smooth crossfade, touch swipe and lightbox. */
export function ProductGallery({ product, color }: ProductGalleryProps) {
  const reduced = useReducedMotion();
  const [selected, setSelected] = React.useState(0);
  const [zoom, setZoom] = React.useState(false);
  const [loupe, setLoupe] = React.useState<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 50,
    y: 50,
  });
  const touchStartX = React.useRef<number | null>(null);
  const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
  const sources = React.useMemo(() => {
    const candidates = [color?.image, ...product.images].filter((src): src is string => Boolean(src));
    return [...new Set(candidates.length ? candidates : [media?.src ?? '/images/placeholder-product.webp'])];
  }, [color?.image, media?.src, product.images]);
  const currentIndex = Math.min(selected, sources.length - 1);
  const current = sources[currentIndex]!;

  // Reset gallery index to the newly chosen color's primary photo when color changes
  React.useEffect(() => {
    if (color?.image) setSelected(0);
  }, [color?.id, color?.image]);

  const goNext = React.useCallback(() => {
    setSelected((prev) => (prev + 1) % sources.length);
  }, [sources.length]);

  const goPrev = React.useCallback(() => {
    setSelected((prev) => (prev - 1 + sources.length) % sources.length);
  }, [sources.length]);

  React.useEffect(() => {
    if (!zoom || sources.length <= 1) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoom, sources.length, goNext, goPrev]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (sources.length <= 1) return;
    touchStartX.current = e.changedTouches[0]?.clientX ?? null;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (sources.length <= 1 || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (endX === undefined) return;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX > 0) goNext();
    else goPrev();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setLoupe({ active: true, x, y });
  };

  const onPointerLeave = () => {
    setLoupe((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  return (
    <div>
      <div className="relative">
        <button
          type="button"
          onClick={() => setZoom(true)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="group relative block aspect-square w-full overflow-hidden rounded-3xl border border-border/80 bg-white text-start shadow-xs transition-[border-color,box-shadow] duration-300 hover:border-secondary/50 hover:shadow-luxury lg:cursor-zoom-in"
          aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current}
              initial={reduced ? undefined : { opacity: 0.35, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0.35 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-full w-full"
            >
              <Image
                src={current}
                alt={media?.alt ?? product.name}
                fill
                priority
                loading="eager"
                sizes="(max-width: 1024px) 100vw, 50vw"
                onError={handleImageError}
                style={
                  loupe.active
                    ? {
                        transformOrigin: `${loupe.x}% ${loupe.y}%`,
                        transform: 'scale(1.95)',
                      }
                    : undefined
                }
                className="object-contain p-1 transition-transform duration-150 ease-out"
              />
            </motion.div>
          </AnimatePresence>
          {sources.length > 1 && (
            <span className="absolute inset-s-4 bottom-4 z-10 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur tabular-nums">
              {toPersianDigits(currentIndex + 1)} / {toPersianDigits(sources.length)}
            </span>
          )}
          <span className="absolute inset-e-4 top-4 z-10 hidden items-center gap-1 rounded-full border border-black/10 bg-white/85 px-2.5 py-1 text-[11px] font-bold text-[#111315] opacity-0 shadow-xs backdrop-blur transition-opacity duration-200 group-hover:opacity-100 lg:inline-flex">
            <ZoomIn className="size-3.5 text-secondary" aria-hidden="true" />
            {loupe.active ? 'بزرگ‌نمایی فعال' : 'کلیک برای تمام‌صفحه'}
          </span>
          <span className="absolute inset-e-4 bottom-4 z-10 flex size-11 items-center justify-center rounded-xl border border-black/10 bg-white/85 text-[#111315] shadow-xs backdrop-blur transition-transform duration-200 group-hover:scale-105">
            <Expand className="size-5" aria-hidden="true" />
          </span>
        </button>

        {sources.length > 1 && (
          <>
            <button
              type="button"
              aria-label="تصویر قبلی"
              onClick={goPrev}
              className="absolute inset-s-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/85 text-[#111315] shadow-md backdrop-blur transition hover:scale-105 hover:bg-white sm:flex"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="تصویر بعدی"
              onClick={goNext}
              className="absolute inset-e-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/85 text-[#111315] shadow-md backdrop-blur transition hover:scale-105 hover:bg-white sm:flex"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {sources.length > 1 && (
        <div className="hide-scrollbar mt-3 flex gap-2 overflow-x-auto overflow-y-hidden py-1 touch-pan-x overscroll-x-contain" role="group" aria-label="تصاویر محصول">
          {sources.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              aria-label={`نمایش تصویر ${toPersianDigits(index + 1)}`}
              aria-pressed={currentIndex === index}
              onClick={() => setSelected(index)}
              className={cn(
                'relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-[border-color,opacity,transform] duration-200 sm:size-20',
                currentIndex === index
                  ? 'border-secondary opacity-100 ring-2 ring-secondary/35'
                  : 'border-border/60 opacity-70 hover:scale-[1.03] hover:opacity-100'
              )}
            >
              <Image src={src} alt="" fill sizes="80px" onError={handleImageError} className="object-contain p-0.5" />
            </button>
          ))}
        </div>
      )}

      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-4xl p-3 sm:p-4">
          <DialogTitle className="pe-10 text-base font-bold">{product.name}</DialogTitle>
          <DialogDescription className="sr-only">
            نمایش بزرگ و با کیفیت تصویر محصول برای بررسی جزئیات
          </DialogDescription>
          <div className="relative mt-2 aspect-square max-h-[70dvh] w-full overflow-hidden rounded-2xl bg-white">
            <Image
              src={current}
              alt={media?.alt ?? product.name}
              fill
              sizes="90vw"
              onError={handleImageError}
              className="object-contain"
            />
            {sources.length > 1 && (
              <>
                <span className="absolute inset-s-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white backdrop-blur tabular-nums">
                  {toPersianDigits(currentIndex + 1)} / {toPersianDigits(sources.length)}
                </span>
                <button
                  type="button"
                  aria-label="تصویر قبلی"
                  onClick={goPrev}
                  className="absolute inset-s-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#111315] shadow-md transition hover:bg-white"
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="تصویر بعدی"
                  onClick={goNext}
                  className="absolute inset-e-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#111315] shadow-md transition hover:bg-white"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
          {sources.length > 1 && (
            <div className="hide-scrollbar mt-3 flex justify-center gap-2 overflow-x-auto overflow-y-hidden py-1 touch-pan-x overscroll-x-contain">
              {sources.map((src, index) => (
                <button
                  key={`zoom-${src}-${index}`}
                  type="button"
                  aria-label={`تصویر ${toPersianDigits(index + 1)}`}
                  aria-pressed={currentIndex === index}
                  onClick={() => setSelected(index)}
                  className={cn(
                    'relative size-14 shrink-0 overflow-hidden rounded-lg border-2 bg-white',
                    currentIndex === index ? 'border-secondary' : 'border-border/60 opacity-65 hover:opacity-100'
                  )}
                >
                  <Image src={src} alt="" fill sizes="56px" onError={handleImageError} className="object-contain p-0.5" />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
