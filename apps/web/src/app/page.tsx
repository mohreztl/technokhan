import { HomePage } from '@/components/home/home-page';
import { getArticles, getProducts, toCardProduct } from '@/lib/data/repository';

/** Persian storefront landing page with server-loaded catalog and editorial content. */
export default async function Page() {
  const [productResult, articles] = await Promise.all([
    getProducts({ limit: 12 }),
    getArticles({ limit: 3 }),
  ]);
  return (
    <HomePage
      products={productResult.data.items.map(toCardProduct)}
      articles={articles}
    />
  );
}
