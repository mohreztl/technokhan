import type { Metadata } from 'next';
import { HomePage } from '@/components/home/home-page';
import { getArticles, getProducts, getStoreBrands, toCardProduct } from '@/lib/data/repository';
import { JsonLd, localBusinessJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'تکنو خان | خرید گجت هوشمند، شارژر، هدفون و لوازم جانبی اورجینال',
  description:
    'فروشگاه تخصصی گجت‌های هوشمند، کابل و شارژر سریع، هندزفری و ایرپاد، پاوربانک، ساعت هوشمند، فلش مموری و لوازم جانبی دیجیتال با تضمین اصالت و ارسال سریع.',
  alternates: { canonical: '/' },
};

/** Persian storefront landing page with server-loaded catalog, editorial content and LocalBusiness schema. */
export default async function Page() {
  const [productResult, articles, brands] = await Promise.all([
    getProducts({ limit: 12 }),
    getArticles({ limit: 3 }),
    getStoreBrands(),
  ]);
  return (
    <>
      <HomePage
        products={productResult.data.items.map(toCardProduct)}
        articles={articles}
        brands={brands}
      />
      <JsonLd data={localBusinessJsonLd()} />
    </>
  );
}
