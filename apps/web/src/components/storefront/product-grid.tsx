'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '@technokhan/shared';
import { effectivePrice, toPersianDigits } from '@technokhan/shared';
import { cn } from '@/lib/utils';
import { handleImageError } from '@/lib/image-fallback';
import { ProductCard } from './product-card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PriceTag } from '@/components/ui/price-tag';
import { Badge } from '@/components/ui/badge';
import { useCartStore } from '@/lib/store/cart-store';
import { ecommerce } from '@/lib/services/analytics';

export interface ProductGridProps {
  products: Product[];
  layout?: 'grid' | 'list';
  className?: string;
  priorityCount?: number;
}

/** Responsive product collection with a rich visual quick-view dialog. */
export function ProductGrid({ products, layout = 'grid', className, priorityCount = 0 }: ProductGridProps) {
  const [quickView, setQuickView] = React.useState<Product | null>(null);
  const [qty, setQty] = React.useState(1);
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);

  const openQuickView = React.useCallback((product: Product) => {
    setQty(1);
    setQuickView(product);
  }, []);

  const quickViewHref = quickView ? `/product/${encodeURIComponent(quickView.slug ?? quickView.id)}` : '/shop';

  return (
    <>
      <div className={cn(layout === 'grid' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 xl:grid-cols-4' : 'grid gap-4', className)}>
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            layout={layout}
            priority={index < priorityCount}
            deferred={index >= 4}
            onQuickView={openQuickView}
          />
        ))}
      </div>

      {quickView && (
        <Dialog open onOpenChange={(open) => { if (!open) setQuickView(null); }}>
          <DialogContent className="max-w-3xl p-4 sm:p-6">
            <div className="grid gap-6 md:grid-cols-[260px_1fr] md:items-start">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-white">
                <Image
                  src={quickView.images[0] ?? '/images/placeholder-product.webp'}
                  alt={quickView.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 260px"
                  onError={handleImageError}
                  className="object-contain p-3"
                />
              </div>

              <div className="flex min-w-0 flex-col">
                <DialogHeader className="mb-3 pe-8 text-start">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <Badge variant="original" size="sm">
                      <ShieldCheck className="size-3" aria-hidden="true" /> اورجینال
                    </Badge>
                    <Badge variant={quickView.stock > 0 ? 'stock' : 'muted'} size="sm">
                      {quickView.stock > 0 ? `موجود (${toPersianDigits(quickView.stock)} عدد)` : 'ناموجود'}
                    </Badge>
                    {quickView.brand && <Badge variant="outline" size="sm">{quickView.brand}</Badge>}
                    {quickView.sku && (
                      <Badge variant="outline" size="sm" className="font-mono tabular-nums" dir="ltr">
                        #{quickView.sku}
                      </Badge>
                    )}
                  </div>
                  <DialogTitle className="text-lg font-black leading-snug sm:text-xl">
                    {quickView.name}
                  </DialogTitle>
                  {quickView.shortDescription && (
                    <DialogDescription className="mt-1.5 line-clamp-2 text-xs leading-6 sm:text-sm">
                      {quickView.shortDescription}
                    </DialogDescription>
                  )}
                </DialogHeader>

                {quickView.features && quickView.features.length > 0 && (
                  <ul className="mb-4 grid gap-1.5 text-xs text-muted-foreground">
                    {quickView.features.slice(0, 3).map((feat) => (
                      <li key={feat} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-secondary" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="rounded-2xl border border-border/70 bg-muted/40 p-3.5">
                  <PriceTag
                    price={effectivePrice(quickView)}
                    originalPrice={quickView.discountPrice ? quickView.price : undefined}
                    size="lg"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {quickView.stock > 0 && (
                    <div className="flex items-center rounded-xl border border-border bg-background" role="group" aria-label="تعداد">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="کاهش تعداد"
                        disabled={qty <= 1}
                        onClick={() => setQty((n) => Math.max(1, n - 1))}
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </Button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">
                        {toPersianDigits(qty)}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="افزایش تعداد"
                        disabled={qty >= quickView.stock}
                        onClick={() => setQty((n) => Math.min(quickView.stock, n + 1))}
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                  <Button
                    className="min-h-11 flex-1"
                    disabled={quickView.stock === 0}
                    onClick={() => {
                      addItem(quickView, qty);
                      ecommerce.addToCart({
                        id: quickView.sku ?? quickView.id,
                        name: quickView.name,
                        category: quickView.category,
                        brand: quickView.brand ?? undefined,
                        price: effectivePrice(quickView) * 10,
                        quantity: qty,
                      });
                      toast.success('به سبد خرید اضافه شد', { description: quickView.name });
                      setQuickView(null);
                      openCart();
                    }}
                  >
                    <ShoppingBag className="size-4" aria-hidden="true" />
                    {quickView.stock > 0 ? 'افزودن به سبد خرید' : 'ناموجود'}
                  </Button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
                  <Link
                    href={quickViewHref}
                    onClick={() => setQuickView(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary hover:underline sm:text-sm"
                  >
                    مشاهده مشخصات کامل و صفحه محصول
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => setQuickView(null)}>
                    بستن
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
