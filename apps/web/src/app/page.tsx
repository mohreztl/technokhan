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
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: {
    absolute: 'تکنو خان | خرید لوازم جانبی موبایل و گجت اورجینال',
  },
  description:
    'خرید اینترنتی لوازم جانبی موبایل، شارژر فست‌شارژ، کابل تایپ‌سی، ایرپاد و پاوربانک اورجینال با قیمت روز از تکنو خان.',
  alternates: { canonical: absoluteUrl('/') },
  openGraph: {
    title: 'تکنو خان | خرید لوازم جانبی موبایل و گجت اورجینال',
    description:
      'بررسی مشخصات فنی و خرید شارژر سریع، کابل شارژ، هندزفری بلوتوثی، پاوربانک و اکسسوری دیجیتال با قیمت روز و ارسال سریع.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'تکنو خان | خرید لوازم جانبی موبایل و گجت اورجینال',
    description:
      'بررسی مشخصات فنی و خرید شارژر سریع، کابل شارژ، هندزفری بلوتوثی، پاوربانک و اکسسوری دیجیتال با قیمت روز و ارسال سریع.',
  },
};

/** Persian storefront landing page with server-loaded live in-stock catalog, categories, editorial content and LocalBusiness schema. */
export default async function Page() {
  const [inStockResult, newestResult, articles, brands, categories] = await Promise.all([
    getProducts({ inStock: true, limit: 32, sortBy: 'popular' }),
    getProducts({ inStock: true, limit: 12, sortBy: 'newest' }),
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
        inStockTotal={inStockResult.data.pagination?.total}
        newestProducts={newestResult.data.items.map(toCardProduct)}
        articles={articles}
        brands={brands}
        categories={categories}
      />
      <JsonLd data={localBusinessJsonLd()} />
    </>
  );
}
