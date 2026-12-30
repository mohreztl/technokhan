'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Eye, GitCompareArrows, Heart, Minus, Plus, ShieldCheck, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { discountPercent, effectivePrice, toPersianDigits, type Product } from '@technokhan/shared';
import { PRODUCT_MEDIA } from '@/content/media-assets';
import { useCartStore } from '@/lib/store/cart-store';
import { useWishlistStore } from '@/lib/store/wishlist-store';
import { COMPARE_LIMIT, useCompareStore } from '@/lib/store/compare-store';
import { useFlyToCart } from '@/components/creative/fly-to-cart';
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
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const openCart = useCartStore((state) => state.openCart);
  const inCartQty = useCartStore(
    (state) => state.items.find((item) => item.product.id === product.id && !item.selection)?.quantity ?? 0
  );
  const totalInCartQty = useCartStore(
    (state) => state.items.filter((item) => item.product.id === product.id).reduce((sum, item) => sum + item.quantity, 0)
  );
  const wished = useWishlistStore((state) => state.ids.includes(product.id));
  const toggleWishlist = useWishlistStore((state) => state.toggle);
  const compared = useCompareStore((state) => state.ids.includes(product.id));
  const toggleCompare = useCompareStore((state) => state.toggle);
  const flyToCart = useFlyToCart();
  const imgBoxRef = React.useRef<HTMLDivElement>(null);
  const [hoverMounted, setHoverMounted] = React.useState(false);
  const media = PRODUCT_MEDIA[product.id as keyof typeof PRODUCT_MEDIA];
  const percent = discountPercent(product);
  const image = product.images[0] ?? media?.src ?? '/images/placeholder-product.webp';
  const secondaryImage =
    product.images[1] && product.images[1] !== image ? product.images[1] : undefined;
  const hasRating = (product.reviewCount ?? 0) > 0 && (product.rating ?? 0) > 0;

  const href = `/product/${encodeURIComponent(product.slug ?? product.id)}`;

  const add = () => {
    flyToCart(imgBoxRef.current, image);
    addItem(product);
    ecommerce.addToCart({
      id: product.sku ?? product.id,
      name: product.name,
      category: product.category,
      brand: product.brand ?? undefined,
      price: effectivePrice(product) * 10,
      quantity: 1,
    });
    toast.success('به سبد خرید اضافه شد', {
      description: product.name,
      action: { label: 'مشاهده سبد', onClick: () => openCart() },
    });
  };

  return (
    <article
      onPointerEnter={(event) => {
        if (secondaryImage && event.pointerType === 'mouse' && !hoverMounted) {
          setHoverMounted(true);
        }
      }}
      className={cn(
        'group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-border/80 bg-card transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-secondary/55 hover:shadow-luxury',
        layout === 'list' && 'grid grid-cols-[128px_1fr] sm:grid-cols-[240px_1fr]',
        className
      )}
      style={deferred ? { contentVisibility: 'auto', containIntrinsicSize: 'auto 680px' } : undefined}
    >
      {/* Luminous Volt specular hairline across top edge on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 z-20 h-[2px] rounded-full bg-gradient-to-l from-transparent via-secondary to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div ref={imgBoxRef} className="relative aspect-square overflow-hidden bg-white">
        <Link href={href} aria-label={`مشاهده ${product.name}`} className="relative block h-full w-full">
          <Image
            src={image}
            alt={media?.alt ?? product.name}
            fill
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            sizes={layout === 'list' ? '(max-width: 639px) calc(100vw - 2rem), 240px' : '(max-width: 639px) calc(100vw - 2rem), (max-width: 1024px) 33vw, 25vw'}
            onError={handleImageError}
            className={cn(
              'object-contain p-0.5 transition-[transform,opacity] duration-500 ease-out',
              secondaryImage ? 'group-hover:scale-95 group-hover:opacity-0' : 'group-hover:scale-[1.06]'
            )}
          />
          {secondaryImage && hoverMounted && (
            <Image
              src={secondaryImage}
              alt=""
              aria-hidden="true"
              fill
              loading="lazy"
              sizes={layout === 'list' ? '(max-width: 639px) 128px, 240px' : '(max-width: 639px) calc(100vw - 2rem), (max-width: 1024px) 33vw, 25vw'}
              onError={handleImageError}
              className="object-contain p-0.5 opacity-0 scale-105 transition-[transform,opacity] duration-500 ease-out group-hover:scale-[1.02] group-hover:opacity-100"
            />
          )}
        </Link>
        <div className="absolute inset-s-2.5 top-2.5 flex flex-col items-start gap-1.5">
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
        <div className="absolute inset-e-2.5 top-2.5 flex gap-1.5">
          <Button
            size="icon-sm"
            variant="ghost"
            className="border border-black/10 bg-white/90 text-[#111315] shadow-xs backdrop-blur transition-transform duration-200 hover:scale-105 hover:border-black/20 hover:bg-white active:scale-75"
            aria-label={wished ? `حذف ${product.name} از علاقه‌مندی‌ها` : `افزودن ${product.name} به علاقه‌مندی‌ها`}
            aria-pressed={wished}
            onClick={() => {
              toggleWishlist(product.id);
              toast(wished ? 'از علاقه‌مندی‌ها حذف شد' : 'به علاقه‌مندی‌ها اضافه شد', {
                description: product.name,
              });
            }}
          >
            <Heart className={cn('size-4 transition-transform duration-200', wished && 'scale-110 fill-accent text-accent')} aria-hidden="true" />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className={cn(
              'border border-black/10 bg-white/90 text-[#111315] shadow-xs backdrop-blur transition-transform duration-200 hover:scale-105 hover:border-black/20 hover:bg-white active:scale-90',
              compared && 'border-secondary bg-secondary/20 text-[#111315]'
            )}
            aria-label={compared ? `حذف ${product.name} از مقایسه` : `افزودن ${product.name} به مقایسه`}
            aria-pressed={compared}
            onClick={() => {
              const selected = toggleCompare(product.id);
              if (!selected && !compared && useCompareStore.getState().ids.length >= COMPARE_LIMIT) {
                toast.error('امکان مقایسه هم‌زمان بیش از ۴ محصول نیست');
              } else {
                toast(selected ? 'به لیست مقایسه اضافه شد' : 'از لیست مقایسه حذف شد', {
                  description: product.name,
                });
              }
            }}
          >
            <GitCompareArrows className="size-4" aria-hidden="true" />
          </Button>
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
        <div className="mt-3 min-h-5">
          {hasRating ? (
            <RatingStars value={product.rating ?? 0} count={product.reviewCount} size="sm" showValue={false} />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
              <ShieldCheck className="size-3.5 text-secondary" aria-hidden="true" />
              ضمانت اصالت و سلامت فنی
            </span>
          )}
        </div>
        <div className="mt-auto pt-4"><PriceTag price={effectivePrice(product)} originalPrice={product.discountPrice ? product.price : undefined} size="md" showDiscount={false} /></div>
        <div className="mt-4 flex gap-2">
          {inCartQty > 0 && product.stock > 0 ? (
            <div
              className="flex min-h-12 flex-1 items-center justify-between rounded-xl border border-secondary/60 bg-secondary/10 px-1"
              role="group"
              aria-label={`تعداد ${product.name} در سبد خرید`}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="کاهش تعداد در سبد"
                onClick={() => updateQuantity(product.id, inCartQty - 1)}
              >
                <Minus className="size-4" aria-hidden="true" />
              </Button>
              <span className="text-sm font-black text-foreground tabular-nums">
                {toPersianDigits(inCartQty)} در سبد
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="افزایش تعداد در سبد"
                disabled={inCartQty >= product.stock}
                onClick={() => updateQuantity(product.id, inCartQty + 1)}
              >
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <Button className="volt-sheen min-h-12 flex-1" size="sm" disabled={product.stock === 0} onClick={add}>
              <ShoppingBag className="size-4" aria-hidden="true" />
              {product.stock === 0 ? (
                'ناموجود'
              ) : totalInCartQty > 0 ? (
                <span>{toPersianDigits(totalInCartQty)} در سبد · افزودن</span>
              ) : (
                <>
                  <span className="sm:hidden">افزودن به سبد</span>
                  <span className="hidden sm:inline">افزودن</span>
                </>
              )}
            </Button>
          )}
          {onQuickView && <Button size="icon" variant="outline" aria-label={`مشاهده سریع ${product.name}`} onClick={() => onQuickView(product)}><Eye className="size-4" aria-hidden="true" /></Button>}
        </div>
      </div>
    </article>
  );
});
