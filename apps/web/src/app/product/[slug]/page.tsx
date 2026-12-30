import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { PRODUCTS, categoryForRawName } from '@technokhan/shared';
import { ProductDetailsClient } from '@/components/storefront/product-details-client';
import {
  getInStockAlternatives,
  getProduct,
  getRelatedArticlesForTopic,
  getRelatedProducts,
  resolveSeoRedirect,
  toCardProduct,
} from '@/lib/data/repository';
import { JsonLd, productPageJsonLd } from '@/lib/seo';
import { clampMetaDescription, clampMetaTitle } from '@/lib/seo-linking';
import { safeDecodeURIComponent } from '@/lib/site';

export const revalidate = 300;

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return PRODUCTS.map((product) => ({ slug: product.id }));
}

/** Product-specific social, search and canonical metadata powered by enriched SEO fields. */
export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const rawSlug = safeDecodeURIComponent((await params).slug);
  if (!rawSlug) return { title: 'محصول پیدا نشد' };
  const result = await getProduct(rawSlug);
  if (!result) return { title: 'محصول پیدا نشد' };
  const product = result.data;
  const canonicalPath = `/product/${product.slug ?? product.id}`;
  const metaTitle = clampMetaTitle(product.seoTitle || `خرید ${product.name}`, 46);
  const rawDesc = (product.seoDescription || product.shortDescription || product.description || '').trim();
  const enrichedDesc =
    rawDesc.length >= 95
      ? rawDesc
      : `${rawDesc ? `${rawDesc} — ` : ''}خرید ${product.name} با قیمت روز، تضمین اصالت کالا و ارسال سریع از فروشگاه تکنو خان.`;
  const metaDescription = clampMetaDescription(enrichedDesc, 122);

  return {
    title: metaTitle,
    description: metaDescription,
    keywords: [
      product.name,
      product.nameEn,
      product.brand ?? '',
      ...(product.tags ?? []).slice(0, 5),
      'خرید گجت اورجینال',
      'تکنو خان',
    ].filter(Boolean),
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      url: canonicalPath,
      images: product.images[0]
        ? [{ url: product.images[0], width: 1200, height: 1200, alt: product.name }]
        : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: metaTitle,
      description: metaDescription,
      images: product.images[0] ? [product.images[0]] : undefined,
    },
  };
}

/** ISR product page with canonical slug enforcement, out-of-stock alternatives, related articles, and JSON-LD. */
export default async function ProductPage({ params }: ProductPageProps) {
  const rawSlug = safeDecodeURIComponent((await params).slug);
  if (!rawSlug) notFound();
  const productResult = await getProduct(rawSlug);

  if (!productResult) {
    const redirectHit = await resolveSeoRedirect(`/product/${rawSlug}`);
    if (redirectHit?.targetPath) permanentRedirect(redirectHit.targetPath);
    notFound();
  }

  const product = productResult.data;
  // Consolidate raw cuid `/product/<id>` requests onto `/product/<slug>`
  if (product.slug && rawSlug !== product.slug) {
    permanentRedirect(`/product/${product.slug}`);
  }

  const taxCategory = categoryForRawName(product.category);
  const [related, alternatives, relatedArticles] = await Promise.all([
    getRelatedProducts(product.slug ?? product.id, 4),
    product.stock <= 0 ? getInStockAlternatives(product, 4) : Promise.resolve([]),
    getRelatedArticlesForTopic(
      [taxCategory?.name, taxCategory?.slug, product.brand, ...(product.tags ?? []).slice(0, 3)],
      3
    ),
  ]);

  return (
    <>
      <ProductDetailsClient
        product={product}
        related={related.map(toCardProduct)}
        inStockAlternatives={alternatives}
        relatedArticles={relatedArticles}
      />
      <JsonLd data={productPageJsonLd(product)} />
    </>
  );
}
