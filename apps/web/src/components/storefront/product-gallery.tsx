'use client';

import * as React from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import { toPersianDigits, type Product, type ProductColor } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { handleImageError } from '@/lib/image-fallback';

export interface ProductGalleryProps {
  product: Product;
  color?: ProductColor;
}

/** Product image gallery with touch swipe, prev/next controls, scrollable thumbnails and interactive zoom lightbox. */
export function ProductGallery({ product, color }: ProductGalleryProps) {
  const [selected, setSelected] = React.useState(0);
  const [zoom, setZoom] = React.useState(false);
  const touchStartX = React.useRef<number | null>(null);
  const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
  const sources = React.useMemo(() => {
    const candidates = [color?.image, ...product.images].filter((src): src is string => Boolean(src));
    return [...new Set(candidates.length ? candidates : [media?.src ?? '/images/placeholder-product.webp'])];
  }, [color?.image, media?.src, product.images]);
  const currentIndex = Math.min(selected, sources.length - 1);
  const current = sources[currentIndex]!;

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

  return (
    <div>
      <div className="relative">
        <button
          type="button"
          onClick={() => setZoom(true)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="group relative block aspect-square w-full overflow-hidden rounded-3xl border border-border bg-white text-start"
          aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
        >
          <Image
            src={current}
            alt={media?.alt ?? product.name}
            fill
            priority
            loading="eager"
            sizes="(max-width: 1024px) 100vw, 50vw"
            onError={handleImageError}
            className="object-contain p-3 transition-transform duration-500 group-hover:scale-[1.025]"
          />
          {sources.length > 1 && (
            <span className="absolute inset-s-4 bottom-4 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white backdrop-blur tabular-nums">
              {toPersianDigits(currentIndex + 1)} / {toPersianDigits(sources.length)}
            </span>
          )}
          <span className="absolute inset-e-4 bottom-4 flex size-11 items-center justify-center rounded-xl border border-black/10 bg-white/80 text-[#111315] shadow-xs backdrop-blur transition-transform group-hover:scale-105">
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
                'relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-opacity sm:size-20',
                currentIndex === index ? 'border-secondary opacity-100' : 'border-border/60 opacity-75 hover:opacity-100'
              )}
            >
              <Image src={src} alt="" fill sizes="80px" onError={handleImageError} className="object-contain p-1" />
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
