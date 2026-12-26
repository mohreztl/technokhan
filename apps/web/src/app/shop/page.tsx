import type { Metadata } from 'next';
import { ShopClient } from '@/components/storefront/shop-client';
import { CategorySeoGuide } from '@/components/storefront/category-seo-guide';
import { getProducts, getStoreBrands, getStoreCategories, toCardProduct } from '@/lib/data/repository';
import { parseShopQuery, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, getShopMetadata, resolveCatalogIndexation, shopPageJsonLd } from '@/lib/seo';

interface ShopPageProps {
  searchParams: Promise<ShopSearchParams>;
}

export async function generateMetadata({ searchParams }: ShopPageProps): Promise<Metadata> {
  return getShopMetadata(await searchParams);
}

/** Filterable product index with URL-derived query, pagination indexing, and CollectionPage schema. */
export default async function ShopPage({ searchParams }: ShopPageProps) {
  const rawParams = await searchParams;
  const query = parseShopQuery(rawParams);
  const { canonical } = resolveCatalogIndexation(rawParams, '/shop');
  const [products, categories, brands] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
  ]);
  return (
    <>
      <ShopClient
        key={JSON.stringify(query)}
        initialProducts={{ ...products.data, items: products.data.items.map(toCardProduct) }}
        categories={categories.map((c) => ({ id: c.slug, name: c.name }))}
        brands={brands}
        initialQuery={query}
      />
      <CategorySeoGuide slug="shop" />
      <JsonLd data={shopPageJsonLd(products.data.items, canonical)} />
    </>
  );
}
