import type { Metadata } from 'next';
import { HomePage } from '@/components/home/home-page';
import {
  getArticles,
  getProducts,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { JsonLd, localBusinessJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    absolute: 'تکنو خان | خرید لوازم جانبی موبایل، شارژر فست‌شارژ و گجت هوشمند',
  },
  description:
    'خرید اینترنتی لوازم جانبی موبایل و گجت هوشمند از تکنو خان؛ آداپتور شارژر فست‌شارژ، کابل تایپ‌سی و آیفون، ایرپاد، هدفون، پاوربانک و ساعت هوشمند با قیمت روز و ضمانت اصالت.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'تکنو خان | فروشگاه تخصصی گجت هوشمند و لوازم جانبی موبایل',
    description:
      'بررسی مشخصات فنی و خرید شارژر سریع، کابل شارژ، هندزفری بلوتوثی، پاوربانک و اکسسوری دیجیتال با قیمت روز و ارسال سریع.',
    url: '/',
  },
};

/** Persian storefront landing page with server-loaded live in-stock catalog, categories, editorial content and LocalBusiness schema. */
export default async function Page() {
  const [inStockResult, newestResult, articles, brands, categories] = await Promise.all([
    getProducts({ inStock: true, limit: 32, sortBy: 'popular' }),
    getProducts({ limit: 12, sortBy: 'newest' }),
    getArticles({ limit: 3 }),
    getStoreBrands(),
    getStoreCategories(),
  ]);

  const seen = new Set<string>();
  const combined = [...inStockResult.data.items, ...newestResult.data.items].filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });

  return (
    <>
      <HomePage
        products={combined.map(toCardProduct)}
        inStockProducts={inStockResult.data.items.map(toCardProduct)}
        newestProducts={newestResult.data.items.map(toCardProduct)}
        articles={articles}
        brands={brands}
        categories={categories}
      />
      <JsonLd data={localBusinessJsonLd()} />
    </>
  );
}
