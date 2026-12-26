'use client';

import { useRecentlyViewed } from '@/lib/store/recently-viewed-store';
import { ProductGrid } from '@/components/storefront/product-grid';
import { SectionHeader } from '@/components/storefront/section-header';

/** Client leaf rendering the shopper's browsing history on the homepage when non-empty. */
export function HomeRecentlyViewed() {
  const { items } = useRecentlyViewed();
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="home-recently-viewed" className="deferred-section container-custom py-8">
      <SectionHeader
        title="ادامه بررسی؛ بازدیدهای اخیر شما"
        description="محصولاتی که اخیراً مشاهده کرده‌اید؛ برای مقایسه سریع یا تکمیل خرید."
        href="/profile?tab=recent"
        linkLabel="همه بازدیدها"
      />
      <ProductGrid products={items.slice(0, 4)} />
    </section>
  );
}
