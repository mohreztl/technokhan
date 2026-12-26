'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Eye, GitCompareArrows, Heart, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { discountPercent, effectivePrice, toPersianDigits, type Product } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { useCartStore } from '@/lib/store/cart-store';
import { useWishlistStore } from '@/lib/store/wishlist-store';
import { COMPARE_LIMIT, useCompareStore } from '@/lib/store/compare-store';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PriceTag } from '@/components/ui/price-tag';
import { RatingStars } from '@/components/ui/rating-stars';
import { handleImageError } from '@/lib/image-fallback';
import { ecommerce } from '@/lib/services/analytics';

export interface ProductCardProps {
  product: Product;
  priority?: boolean;
  deferred?: boolean;
  layout?: 'grid' | 'list';
  onQuickView?: (product: Product) => void;
  className?: string;
}

/** Interactive catalog card with persistent cart, wishlist, compare and quick-view actions. */
export const ProductCard = React.memo(function ProductCard({ product, priority = false, deferred = false, layout = 'grid', onQuickView, className }: ProductCardProps) {
  const addItem = useCartStore((state) => state.addItem);
  const wished = useWishlistStore((state) => state.ids.includes(product.id));
  const toggleWishlist = useWishlistStore((state) => state.toggle);
  const compared = useCompareStore((state) => state.ids.includes(product.id));
  const toggleCompare = useCompareStore((state) => state.toggle);
  const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
  const percent = discountPercent(product);
  const image = product.images[0] ?? media?.src ?? '/images/placeholder-product.webp';

  const href = `/product/${encodeURIComponent(product.slug ?? product.id)}`;

  const add = () => {
    addItem(product);
    ecommerce.addToCart({
      id: product.sku ?? product.id,
      name: product.name,
      category: product.category,
      brand: product.brand ?? undefined,
      price: effectivePrice(product) * 10,
      quantity: 1,
    });
    toast.success('به سبد خرید اضافه شد', { description: product.name });
  };

  return (
    <article className={cn('group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-border/80 bg-card transition-transform duration-300 hover:-translate-y-1 hover:border-secondary/45 hover:shadow-luxury', layout === 'list' && 'sm:grid sm:grid-cols-[240px_1fr]', className)} style={deferred ? { contentVisibility: 'auto', containIntrinsicSize: 'auto 680px' } : undefined}>
      <div className="relative aspect-[4/3] overflow-hidden bg-[#e3e6e2] sm:aspect-[1/1.04]">
        <Link href={href} aria-label={`مشاهده ${product.name}`} className="relative block h-full w-full">
          <Image src={image} alt={media?.alt ?? product.name} fill loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} sizes={layout === 'list' ? '(max-width: 639px) calc(100vw - 2rem), 240px' : '(max-width: 639px) calc(100vw - 2rem), (max-width: 1024px) 33vw, 25vw'} onError={handleImageError} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        </Link>
        <div className="absolute inset-s-3 top-3 flex flex-col items-start gap-2">
          {percent > 0 && <Badge variant="deal">{toPersianDigits(percent)}٪ تخفیف</Badge>}
          {product.stock === 0 ? (
            <Badge
              variant="muted"
              className="border-white/15 bg-[#090b0c]/78 text-white/90 backdrop-blur-md"
            >
              ناموجود
            </Badge>
          ) : product.stock <= 5 ? (
            <Badge
              variant="warning"
              className="border-amber-400/40 bg-[#090b0c]/85 text-amber-300 backdrop-blur-md"
            >
              تنها {toPersianDigits(product.stock)} عدد
            </Badge>
          ) : (
            <Badge
              variant="stock"
              className="border-[#c8f45a]/35 bg-[#090b0c]/82 text-[#c8f45a] backdrop-blur-md"
            >
              <span className="size-1.5 rounded-full bg-[#c8f45a]" aria-hidden="true" />
              آماده ارسال
            </Badge>
          )}
        </div>
        <div className="absolute inset-e-3 top-3 flex gap-2">
          <Button size="icon-sm" variant="glass" aria-label={wished ? `حذف ${product.name} از علاقه‌مندی‌ها` : `افزودن ${product.name} به علاقه‌مندی‌ها`} aria-pressed={wished} onClick={() => toggleWishlist(product.id)}><Heart className={cn('size-4', wished && 'fill-accent text-accent')} aria-hidden="true" /></Button>
          <Button size="icon-sm" variant="glass" aria-label={compared ? `حذف ${product.name} از مقایسه` : `افزودن ${product.name} به مقایسه`} aria-pressed={compared} onClick={() => {
            const selected = toggleCompare(product.id);
            if (!selected && !compared && useCompareStore.getState().ids.length >= COMPARE_LIMIT) {
              toast.error('امکان مقایسه هم‌زمان بیش از ۴ محصول نیست');
            }
          }}><GitCompareArrows className="size-4" aria-hidden="true" /></Button>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex min-w-0 items-center gap-2">
            {product.brand && <span className="truncate" dir="ltr">{product.brand}</span>}
            {product.sku && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums" dir="ltr">
                #{product.sku}
              </span>
            )}
          </div>
          {product.editorChoice && <Badge variant="original" size="sm"><Check className="size-3" aria-hidden="true" /> منتخب سردبیر</Badge>}
        </div>
        <h3 className="line-clamp-2 min-h-14 text-lg font-bold leading-7 text-foreground sm:min-h-12 sm:text-base sm:leading-6">
          <Link href={href} className="transition-colors hover:text-secondary">{product.name}</Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground sm:hidden">{product.shortDescription}</p>
        <div className="mt-3"><RatingStars value={product.rating ?? 0} count={product.reviewCount} size="sm" showValue={false} /></div>
        <div className="mt-auto pt-4"><PriceTag price={effectivePrice(product)} originalPrice={product.discountPrice ? product.price : undefined} size="md" showDiscount={false} /></div>
        <div className="mt-4 flex gap-2">
          <Button className="min-h-12 flex-1" size="sm" disabled={product.stock === 0} onClick={add}><ShoppingBag className="size-4" aria-hidden="true" />{product.stock === 0 ? 'ناموجود' : <><span className="sm:hidden">افزودن به سبد</span><span className="hidden sm:inline">افزودن</span></>}</Button>
          {onQuickView && <Button size="icon" variant="outline" aria-label={`مشاهده سریع ${product.name}`} onClick={() => onQuickView(product)}><Eye className="size-4" aria-hidden="true" /></Button>}
        </div>
      </div>
    </article>
  );
});
