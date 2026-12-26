import type { Metadata } from 'next';
import { createElement } from 'react';
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_NAME_EN,
  CONTACT,
  categoryForRawName,
  findCategory,
  findStoreBrand,
  findStoreCategory,
  PRODUCT_CATEGORY_LABELS,
  SHIPPING,
  SOCIAL_MEDIA,
  effectivePrice,
  type Article,
  type FaqItem,
  type Product,
} from '@technokhan/shared';
import { absoluteUrl } from '@/lib/site';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';

export type JsonLdData = Record<string, unknown>;

const ORGANIZATION_ID = () => absoluteUrl('/#organization');
const WEBSITE_ID = () => absoluteUrl('/#website');
const LOCAL_BUSINESS_ID = () => absoluteUrl('/#localbusiness');

const RASTER_LOGO = () => ({
  '@type': 'ImageObject',
  url: absoluteUrl('/icons/icon-512.png'),
  width: 512,
  height: 512,
});

const ACTIVE_SOCIAL_LINKS = () => Object.values(SOCIAL_MEDIA).filter((u) => Boolean(u && u.trim()));

/** Absolute URL for a public asset path; leaves already-absolute URLs untouched. */
function toAbsolute(path: string): string {
  return /^https?:\/\//i.test(path) ? path : absoluteUrl(path);
}

/** Toman → Rial (schema.org has no IRT code; IRR is the ISO currency). */
const tomanToRial = (toman: number) => toman * 10;

function ratingOf(entity: Pick<Product, 'rating' | 'reviewCount'>) {
  if (!entity.rating || !entity.reviewCount) return undefined;
  return {
    '@type': 'AggregateRating',
    ratingValue: entity.rating,
    reviewCount: entity.reviewCount,
    bestRating: 5,
    worstRating: 1,
  };
}

export function getShopMetadata(params: ShopSearchParams): Metadata {
  const index = shopQueryToSearchParams(parseShopQuery(params)) === '';
  return {
    title: 'خرید لوازم جانبی موبایل و گجت اورجینال',
    description:
      'لیست قیمت روز و خرید شارژر فست‌شارژ، کابل تایپ‌سی، هندزفری بلوتوثی، پاوربانک و گجت اورجینال با فیلتر برند و ارسال سریع تکنو خان.',
    keywords: ['خرید لوازم جانبی موبایل', 'فروشگاه گجت هوشمند', 'خرید شارژر فست شارژ', 'کابل تایپ سی', 'پاوربانک', 'ایرپاد', 'تکنو خان'],
    alternates: { canonical: '/shop' },
    robots: {
      index,
      follow: true,
      googleBot: { index, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    openGraph: {
      title: 'خرید لوازم جانبی موبایل و گجت اورجینال | تکنو خان',
      description: 'جستجو، فیلتر تخصصی و مقایسه لوازم جانبی و گجت‌های دیجیتال با ضمانت سلامت و ارسال سریع.',
      url: '/shop',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'فروشگاه اینترنتی تکنو خان',
      description: 'خرید هوشمندانه گجت و لوازم جانبی موبایل با قیمت روز و مشخصات فنی دقیق.',
    },
  };
}

export function organizationJsonLd(): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    '@id': ORGANIZATION_ID(),
    name: APP_NAME,
    alternateName: [APP_NAME_EN, 'فروشگاه اینترنتی تکنو خان', 'TechnoKhan Iran'],
    url: absoluteUrl('/'),
    logo: RASTER_LOGO(),
    description: APP_DESCRIPTION,
    email: CONTACT.email,
    areaServed: { '@type': 'Country', name: 'IR' },
    knowsAbout: [
      'گجت هوشمند',
      'لوازم جانبی موبایل اورجینال',
      'شارژر فست شارژ و کابل تایپ سی',
      'هدفون، هندزفری و ایرپاد',
      'پاوربانک و شارژر همراه',
      'ساعت هوشمند و لوازم جانبی کامپیوتر',
    ],
    sameAs: ACTIVE_SOCIAL_LINKS(),
    contactPoint: [
      {
        '@type': 'ContactPoint',
        email: CONTACT.email,
        contactType: 'customer service',
        areaServed: 'IR',
        availableLanguage: ['fa'],
      },
    ],
  };
}

/** WebSite graph with the storefront's canonical search endpoint. */
export function websiteJsonLd(): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID(),
    name: APP_NAME,
    alternateName: APP_NAME_EN,
    url: absoluteUrl('/'),
    inLanguage: 'fa-IR',
    publisher: { '@id': ORGANIZATION_ID() },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${absoluteUrl('/shop')}?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function localBusinessJsonLd(): JsonLdData {
  const { lat, lng } = CONTACT.location;
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    '@id': LOCAL_BUSINESS_ID(),
    name: APP_NAME,
    alternateName: APP_NAME_EN,
    description: APP_DESCRIPTION,
    url: absoluteUrl('/'),
    image: [absoluteUrl('/images/hero/hero-gadgets.webp'), absoluteUrl('/images/categories/chargers.webp')],
    logo: RASTER_LOGO(),
    ...(CONTACT.phoneEn ? { telephone: CONTACT.phoneEn } : {}),
    email: CONTACT.email,
    parentOrganization: { '@id': ORGANIZATION_ID() },
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONTACT.addressEn,
      addressLocality: 'Tehran',
      addressCountry: 'IR',
    },
    geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng },
    hasMap: `https://www.google.com/maps?q=${lat},${lng}`,
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
        opens: '08:00',
        closes: '20:00',
      },
    ],
    sameAs: ACTIVE_SOCIAL_LINKS(),
  };
}

export function productJsonLd(product: Product, url: string): JsonLdData {
  const price = effectivePrice(product);
  const tax = categoryForRawName(product.category) ?? findStoreCategory(product.category);
  const knownBrand = product.brand ? findStoreBrand(product.brand) : undefined;
  const brandLabel = knownBrand ? knownBrand.name : product.brand;
  const priceValidUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const images =
    product.images.length > 0 ? product.images.map(toAbsolute) : [absoluteUrl('/og-image.png')];
  const additionalProperty =
    product.specifications && product.specifications.length > 0
      ? product.specifications.slice(0, 12).map((spec) => ({
          '@type': 'PropertyValue',
          name: spec.label,
          value: spec.value,
        }))
      : undefined;

  const reviews =
    product.reviews && product.reviews.length > 0
      ? product.reviews.slice(0, 10).map((review) => ({
          '@type': 'Review',
          author: { '@type': 'Person', name: review.userName },
          reviewRating: {
            '@type': 'Rating',
            ratingValue: review.rating,
            bestRating: 5,
            worstRating: 1,
          },
          reviewBody: review.comment,
          datePublished:
            typeof review.createdAt === 'string'
              ? review.createdAt.slice(0, 10)
              : review.createdAt.toISOString().slice(0, 10),
        }))
      : undefined;

  const hasDiscount = price > 0 && product.price > price;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    alternateName: product.nameEn,
    description: product.seoDescription ?? product.shortDescription ?? product.description,
    image: images,
    sku: product.sku ?? product.id,
    mpn: product.sku ?? product.id,
    category: tax?.name ?? PRODUCT_CATEGORY_LABELS[product.category] ?? product.category,
    brand: brandLabel
      ? {
          '@type': 'Brand',
          name: brandLabel,
          ...(knownBrand?.logo ? { logo: toAbsolute(knownBrand.logo) } : {}),
          ...(knownBrand ? { url: absoluteUrl(`/brand/${knownBrand.id}`) } : {}),
        }
      : undefined,
    additionalProperty,
    url,
    aggregateRating: ratingOf(product),
    review: reviews,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'IRR',
      ...(price > 0 ? { price: tomanToRial(price) } : {}),
      ...(hasDiscount
        ? {
            priceSpecification: [
              {
                '@type': 'UnitPriceSpecification',
                priceType: 'https://schema.org/SalePrice',
                price: tomanToRial(price),
                priceCurrency: 'IRR',
              },
              {
                '@type': 'UnitPriceSpecification',
                priceType: 'https://schema.org/ListPrice',
                price: tomanToRial(product.price),
                priceCurrency: 'IRR',
              },
            ],
          }
        : {}),
      priceValidUntil,
      availability:
        product.stock > 0 && price > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': ORGANIZATION_ID() },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: price >= SHIPPING.freeThreshold ? 0 : tomanToRial(SHIPPING.cost),
          currency: 'IRR',
        },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IR' },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 4, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
  };
}

/** Product graph plus the visible Home → Shop → Category → [Brand] → Product breadcrumb. */
export function productPageJsonLd(product: Product): JsonLdData[] {
  const path = `/product/${product.slug ?? product.id}`;
  const tax = categoryForRawName(product.category) ?? findStoreCategory(product.category);
  const bundled = tax ? undefined : findCategory(product.category);
  const categoryName = tax?.name ?? bundled?.name ?? product.category;
  const categoryHref = `/category/${tax?.slug ?? bundled?.id ?? encodeURIComponent(product.category)}`;
  const knownBrand = product.brand ? findStoreBrand(product.brand) : undefined;
  return [
    productJsonLd(product, absoluteUrl(path)),
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'فروشگاه', href: '/shop' },
      { name: categoryName, href: categoryHref },
      ...(knownBrand ? [{ name: knownBrand.nameFa, href: `/brand/${knownBrand.id}` }] : []),
      { name: product.name, href: path },
    ]),
  ];
}

function productItemListNode(products: Product[], path: string, name: string): JsonLdData {
  return {
    '@type': 'ItemList',
    name,
    url: absoluteUrl(path),
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: absoluteUrl(`/product/${product.slug ?? product.id}`),
      name: product.name,
      image: product.images[0] ? toAbsolute(product.images[0]) : undefined,
    })),
  };
}

export function productListJsonLd(products: Product[], path: string, name: string): JsonLdData {
  return {
    '@context': 'https://schema.org',
    ...productItemListNode(products, path, name),
  };
}

export function categoryPageJsonLd(
  category: { id: string; name: string; description?: string },
  products: Product[],
  faqItems?: FaqItem[]
): JsonLdData[] {
  const graphs: JsonLdData[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: category.name,
      description: category.description,
      inLanguage: 'fa-IR',
      url: absoluteUrl(`/category/${category.id}`),
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: productItemListNode(products, `/category/${category.id}`, category.name),
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'فروشگاه', href: '/shop' },
      { name: category.name, href: `/category/${category.id}` },
    ]),
  ];
  if (faqItems && faqItems.length > 0) {
    graphs.push(faqJsonLd(faqItems));
  }
  return graphs;
}

export function brandPageJsonLd(
  brand: { id: string; name: string; nameFa: string; logo?: string; description?: string },
  products: Product[],
  faqItems?: FaqItem[]
): JsonLdData[] {
  const path = `/brand/${encodeURIComponent(brand.id)}`;
  const graphs: JsonLdData[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `محصولات ${brand.nameFa} (${brand.name})`,
      description: brand.description,
      inLanguage: 'fa-IR',
      url: absoluteUrl(path),
      isPartOf: { '@id': WEBSITE_ID() },
      about: {
        '@type': 'Brand',
        name: brand.name,
        alternateName: brand.nameFa,
        url: absoluteUrl(path),
        ...(brand.logo ? { logo: toAbsolute(brand.logo) } : {}),
      },
      mainEntity: productItemListNode(products, path, `محصولات ${brand.nameFa}`),
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'برندها', href: '/brands' },
      { name: brand.nameFa, href: path },
    ]),
  ];
  if (faqItems && faqItems.length > 0) {
    graphs.push(faqJsonLd(faqItems));
  }
  return graphs;
}

/**
 * Google shows FAQ rich results only for a page whose visible content is the
 * questions themselves — so this belongs on /faq and on a service page, never
 * on a page that merely links to them.
 */
export function faqJsonLd(items: FaqItem[]): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function articleJsonLd(article: Article, url: string): JsonLdData {
  const coverUrl = article.cover?.trim()
    ? toAbsolute(article.cover)
    : absoluteUrl('/images/blog/gan-guide.webp');
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: article.title,
    description: article.excerpt,
    image: [coverUrl],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    author: { '@type': 'Person', name: article.author.name, jobTitle: article.author.role },
    publisher: { '@id': ORGANIZATION_ID() },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    articleSection: article.category,
    keywords: article.tags.join('، '),
    inLanguage: 'fa-IR',
    url,
  };
}

export interface BreadcrumbJsonLdItem {
  name: string;
  href?: string;
}

export function breadcrumbJsonLd(items: BreadcrumbJsonLdItem[]): JsonLdData {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.href ? absoluteUrl(item.href) : undefined,
    })),
  };
}

/** Serialises JSON-LD safely for an inline script (no `</script>` break-outs). */
export function serializeJsonLd(data: JsonLdData | JsonLdData[]): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Renders one or more JSON-LD graphs in a `<script type="application/ld+json">`. */
export function JsonLd({ data }: { data: JsonLdData | JsonLdData[] }) {
  return createElement('script', {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: serializeJsonLd(data) },
  });
}
