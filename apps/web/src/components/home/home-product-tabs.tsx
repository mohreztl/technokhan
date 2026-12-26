'use client';

import { toPersianDigits, type Product } from '@technokhan/shared';
import { ProductGrid } from '@/components/storefront/product-grid';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface HomeProductTabsProps {
  products: Product[];
  inStockProducts?: Product[];
  newestProducts?: Product[];
}

export function HomeProductTabs({ products, inStockProducts, newestProducts }: HomeProductTabsProps) {
  const ready = (inStockProducts && inStockProducts.length > 0
    ? inStockProducts
    : products.filter((p) => p.stock > 0)
  ).slice(0, 8);

  const popular = [...products]
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0) || (b.salesCount ?? 0) - (a.salesCount ?? 0))
    .slice(0, 8);

  const newest = [...(newestProducts && newestProducts.length > 0 ? newestProducts : products)]
    .sort((a, b) => Date.parse(String(b.createdAt ?? '')) - Date.parse(String(a.createdAt ?? '')))
    .slice(0, 8);

  const readyIds = new Set(ready.map((p) => p.id));
  const editorsRaw = products.filter((product) => product.editorChoice || product.featured);
  const editorsDistinct = editorsRaw.filter((p) => !readyIds.has(p.id));
  const editors = (
    editorsRaw.length >= 4
      ? editorsRaw
      : editorsDistinct.length >= 4
        ? editorsDistinct
        : [...products].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
  ).slice(0, 8);

  return (
    <Tabs defaultValue={ready.length > 0 ? 'instock' : 'popular'}>
      <TabsList label="ویترین محصولات منتخب">
        {ready.length > 0 && (
          <TabsTrigger value="instock">
            آماده ارسال
            <span className="rounded-full bg-secondary/15 px-1.5 py-0.5 text-[10px] font-black text-secondary tabular-nums">
              {toPersianDigits(ready.length)}
            </span>
          </TabsTrigger>
        )}
        <TabsTrigger value="popular">پرفروش‌ترین‌ها</TabsTrigger>
        <TabsTrigger value="newest">جدیدترین‌ها</TabsTrigger>
        <TabsTrigger value="editors">منتخب تکنو خان</TabsTrigger>
      </TabsList>
      {ready.length > 0 && (
        <TabsContent value="instock">
          <ProductGrid products={ready} />
        </TabsContent>
      )}
      <TabsContent value="popular">
        <ProductGrid products={popular} />
      </TabsContent>
      <TabsContent value="newest">
        <ProductGrid products={newest} />
      </TabsContent>
      <TabsContent value="editors">
        <ProductGrid products={editors} />
      </TabsContent>
    </Tabs>
  );
}
