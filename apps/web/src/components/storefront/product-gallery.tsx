'use client';

import * as React from 'react';
import Image from 'next/image';
import { Expand } from 'lucide-react';
import { toPersianDigits, type Product, type ProductColor } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { handleImageError } from '@/lib/image-fallback';

export interface ProductGalleryProps {
  product: Product;
  color?: ProductColor;
}

/** Product image gallery with touch swipe, color-linked sources, scrollable thumbnails and zoom dialog. */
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
    // RTL: swipe right advances to next image, swipe left goes back (or wrap smoothly)
    setSelected((prev) =>
      deltaX > 0 ? (prev + 1) % sources.length : (prev - 1 + sources.length) % sources.length
    );
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => setZoom(true)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="group relative block aspect-square w-full overflow-hidden rounded-3xl border border-border bg-[#e3e6e2] text-start"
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
          className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
        />
        {sources.length > 1 && (
          <span className="absolute inset-s-4 bottom-4 rounded-full bg-black/65 px-2.5 py-1 text-xs font-bold text-white backdrop-blur tabular-nums lg:hidden">
            {toPersianDigits(currentIndex + 1)} / {toPersianDigits(sources.length)}
          </span>
        )}
        <span className="absolute inset-e-4 bottom-4 flex size-11 items-center justify-center rounded-xl border border-black/10 bg-white/75 text-[#111315] backdrop-blur">
          <Expand className="size-5" aria-hidden="true" />
        </span>
      </button>
      {sources.length > 1 && (
        <div className="hide-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="تصاویر محصول">
          {sources.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              aria-label={`نمایش تصویر ${index + 1}`}
              aria-pressed={currentIndex === index}
              onClick={() => setSelected(index)}
              className={cn(
                'relative size-16 shrink-0 overflow-hidden rounded-xl border-2 bg-[#e3e6e2] sm:size-20',
                currentIndex === index ? 'border-secondary' : 'border-transparent'
              )}
            >
              <Image src={src} alt="" fill sizes="80px" onError={handleImageError} className="object-cover" />
            </button>
          ))}
        </div>
      )}
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-4xl p-2">
          <DialogTitle className="sr-only">تصویر بزرگ {product.name}</DialogTitle>
          <DialogDescription className="sr-only">نمایش بزرگ و با کیفیت تصویر محصول برای بررسی جزئیات</DialogDescription>
          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#e3e6e2]">
            <Image src={current} alt={media?.alt ?? product.name} fill sizes="90vw" onError={handleImageError} className="object-contain" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
