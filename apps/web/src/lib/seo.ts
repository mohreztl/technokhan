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
  toPersianDigits,
  type Article,
  type FaqItem,
  type Product,
  type StoreBrandInfo,
  type StoreCategoryInfo,
} from '@technokhan/shared';
import { absoluteUrl } from '@/lib/site';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';

export type JsonLdData = Record<string, unknown>;

const ORGANIZATION_ID = () => absoluteUrl('/#organization');
const WEBSITE_ID = () => absoluteUrl('/#website');
const LOCAL_BUSINESS_ID = () => absoluteUrl('/#localbusiness');
const RETURN_POLICY_ID = () => absoluteUrl('/#return-policy');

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
const tomanToRial = (toman: number) => Math.round(toman * 10);

function isCleanEnglishName(name?: string | null): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  if (trimmed.length < 3) return false;
  if (/^product-\d+$/i.test(trimmed) || trimmed.includes('%')) return false;
  return true;
}

/**
 * Distinguishes pure pagination (`?page=2+` with zero filter/sort/search params)
 * from faceted filter URLs so paginated catalog pages remain crawlable & indexable
 * with self-referencing canonicals while faceted permutations stay `noindex, follow`.
 */
export function resolveCatalogIndexation(
  params: ShopSearchParams,
  basePath: string
): { index: boolean; canonical: string; page: number } {
  const parsed = parseShopQuery(params);
  const fullQs = shopQueryToSearchParams(parsed);
  if (fullQs === '') {
    return { index: true, canonical: basePath, page: 1 };
  }
  const withoutPage = shopQueryToSearchParams({ ...parsed, page: 1 });
  if (withoutPage === '' && parsed.page && parsed.page > 1) {
    return { index: true, canonical: `${basePath}?page=${parsed.page}`, page: parsed.page };
  }
  return { index: false, canonical: basePath, page: parsed.page ?? 1 };
}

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
  const { index, canonical, page } = resolveCatalogIndexation(params, '/shop');
  const title =
    page > 1
      ? `خرید لوازم جانبی موبایل و گجت اورجینال — صفحه ${toPersianDigits(page)}`
      : 'خرید لوازم جانبی موبایل و گجت اورجینال';
  return {
    title,
    description:
      'لیست قیمت روز و خرید شارژر فست‌شارژ، کابل تایپ‌سی، هندزفری بلوتوثی و پاوربانک اورجینال با ارسال سریع تکنو خان.',
    keywords: ['خرید لوازم جانبی موبایل', 'فروشگاه گجت هوشمند', 'خرید شارژر فست شارژ', 'کابل تایپ سی', 'پاوربانک', 'ایرپاد', 'تکنو خان'],
    alternates: { canonical },
    robots: {
      index,
      follow: true,
      googleBot: { index, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    openGraph: {
      title: `${title} | تکنو خان`,
      description: 'جستجو، فیلتر تخصصی و مقایسه لوازم جانبی و گجت‌های دیجیتال با ضمانت سلامت و ارسال سریع.',
      url: canonical,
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
    ...(CONTACT.phoneEn ? { telephone: CONTACT.phoneEn } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONTACT.addressEn,
      addressLocality: 'Tehran',
      addressCountry: 'IR',
    },
    areaServed: { '@type': 'Country', name: 'IR' },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      '@id': RETURN_POLICY_ID(),
      applicableCountry: 'IR',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 7,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/FreeReturn',
    },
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
        ...(CONTACT.phoneEn ? { telephone: CONTACT.phoneEn } : {}),
        contactType: 'customer service',
        areaServed: 'IR',
        availableLanguage: ['fa'],
      },
    ],
  };
}

/** WebSite graph with the storefront's canonical search EntryPoint. */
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
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${absoluteUrl('/shop')}?search={search_term_string}`,
      },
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
    ...(isCleanEnglishName(product.nameEn) ? { alternateName: product.nameEn } : {}),
    description: product.seoDescription ?? product.shortDescription ?? product.description,
    image: images,
    sku: product.sku ?? product.id,
    ...(product.sku ? { mpn: product.sku } : {}),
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
    ...(price > 0
      ? {
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'IRR',
            price: tomanToRial(price),
            ...(hasDiscount
              ? {
                  priceSpecification: {
                    '@type': 'UnitPriceSpecification',
                    priceType: 'https://schema.org/StrikethroughPrice',
                    price: tomanToRial(product.price),
                    priceCurrency: 'IRR',
                  },
                }
              : {}),
            priceValidUntil,
            availability:
              product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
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
            hasMerchantReturnPolicy: { '@id': RETURN_POLICY_ID() },
          },
        }
      : {}),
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

export function shopPageJsonLd(products: Product[], canonicalPath = '/shop'): JsonLdData[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'فروشگاه لوازم جانبی موبایل و گجت تکنو خان',
      description: APP_DESCRIPTION,
      inLanguage: 'fa-IR',
      url: absoluteUrl(canonicalPath),
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: productItemListNode(products, canonicalPath, 'محصولات فروشگاه تکنو خان'),
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'فروشگاه', href: '/shop' },
    ]),
  ];
}

export function categoriesIndexJsonLd(categories: StoreCategoryInfo[]): JsonLdData[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'دسته‌بندی لوازم جانبی موبایل و گجت هوشمند',
      inLanguage: 'fa-IR',
      url: absoluteUrl('/categories'),
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: categories.length,
        itemListElement: categories.map((cat, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: cat.name,
          url: absoluteUrl(`/category/${encodeURIComponent(cat.slug)}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'دسته‌بندی‌ها', href: '/categories' },
    ]),
  ];
}

export function brandsIndexJsonLd(brands: StoreBrandInfo[]): JsonLdData[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'برندهای معتبر لوازم جانبی و گجت اورجینال',
      inLanguage: 'fa-IR',
      url: absoluteUrl('/brands'),
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: brands.length,
        itemListElement: brands.map((brand, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${brand.nameFa} (${brand.name})`,
          url: absoluteUrl(`/brand/${encodeURIComponent(brand.id)}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'برندها', href: '/brands' },
    ]),
  ];
}

export function aboutPageJsonLd(): JsonLdData[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'درباره تکنو خان',
      url: absoluteUrl('/about'),
      inLanguage: 'fa-IR',
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: { '@id': ORGANIZATION_ID() },
    },
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'درباره ما', href: '/about' },
    ]),
  ];
}

export function contactPageJsonLd(): JsonLdData[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'تماس با تکنو خان',
      url: absoluteUrl('/contact'),
      inLanguage: 'fa-IR',
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: { '@id': ORGANIZATION_ID() },
    },
    localBusinessJsonLd(),
    breadcrumbJsonLd([
      { name: 'خانه', href: '/' },
      { name: 'تماس با ما', href: '/contact' },
    ]),
  ];
}

export function categoryPageJsonLd(
  category: { id: string; name: string; description?: string },
  products: Product[],
  faqItems?: FaqItem[],
  canonicalPath?: string
): JsonLdData[] {
  const targetPath = canonicalPath ?? `/category/${category.id}`;
  const graphs: JsonLdData[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: category.name,
      description: category.description,
      inLanguage: 'fa-IR',
      url: absoluteUrl(targetPath),
      isPartOf: { '@id': WEBSITE_ID() },
      mainEntity: productItemListNode(products, targetPath, category.name),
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
  faqItems?: FaqItem[],
  canonicalPath?: string
): JsonLdData[] {
  const path = `/brand/${encodeURIComponent(brand.id)}`;
  const targetPath = canonicalPath ?? path;
  const graphs: JsonLdData[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `محصولات ${brand.nameFa} (${brand.name})`,
      description: brand.description,
      inLanguage: 'fa-IR',
      url: absoluteUrl(targetPath),
      isPartOf: { '@id': WEBSITE_ID() },
      about: {
        '@type': 'Brand',
        name: brand.name,
        alternateName: brand.nameFa,
        url: absoluteUrl(path),
        ...(brand.logo ? { logo: toAbsolute(brand.logo) } : {}),
      },
      mainEntity: productItemListNode(products, targetPath, `محصولات ${brand.nameFa}`),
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
 * questions themselves — so this belongs on /faq and on a page with rendered `<details>`.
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
  const isEditorialTeam = /تحریریه|تکنو\s*خان|تیم|technokhan/i.test(article.author.name);
  const bodyWords = article.body.reduce((acc, block) => {
    if ('text' in block && typeof block.text === 'string') {
      return acc + block.text.split(/\s+/).filter(Boolean).length;
    }
    if (block.kind === 'list') {
      return acc + block.items.join(' ').split(/\s+/).filter(Boolean).length;
    }
    return acc;
  }, 0);

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: article.title,
    description: article.seoDescription ?? article.excerpt,
    image: [coverUrl],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    author: isEditorialTeam
      ? { '@type': 'Organization', name: article.author.name, url: absoluteUrl('/') }
      : { '@type': 'Person', name: article.author.name, jobTitle: article.author.role },
    publisher: { '@id': ORGANIZATION_ID() },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    articleSection: article.category,
    keywords: article.tags.join('، '),
    ...(bodyWords > 0 ? { wordCount: bodyWords } : {}),
    ...(article.readingMinutes > 0 ? { timeRequired: `PT${Math.max(1, Math.round(article.readingMinutes))}M` } : {}),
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
