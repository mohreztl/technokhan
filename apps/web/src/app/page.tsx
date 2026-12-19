import type { Metadata } from 'next';
import { HomePage } from '@/components/home/home-page';
import { getArticles, getProducts, getStoreBrands, toCardProduct } from '@/lib/data/repository';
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
