import {
  SHIPPING,
  STORE_BRANDS,
  STORE_CATEGORIES,
  categoryForRawName,
  findStoreBrand,
  findStoreCategory,
  normalizeTaxonomyText,
  toPersianDigits,
  type FaqItem,
  type Product,
  type StoreBrand,
  type StoreCategory,
} from '@technokhan/shared';

/**
 * Semantic horizontal category clusters so every category and product page links
 * to complementary sibling categories (zero orphan hubs, max 2-click crawl depth).
 */
export const CATEGORY_CLUSTER_LINKS: Record<string, string[]> = {
  'cables-chargers': ['phone-cables', 'car-chargers', 'multi-chargers', 'powerbank', 'adapters-hubs'],
  'phone-cables': ['cables-chargers', 'car-chargers', 'powerbank', 'adapters-hubs', 'aux-cables'],
  headphones: ['airpods', 'speakers', 'aux-cables', 'adapters-hubs', 'smartwatch'],
  airpods: ['headphones', 'phone-cases', 'cables-chargers', 'smartwatch', 'powerbank'],
  holders: ['car-chargers', 'phone-cases', 'aux-cables', 'cables-chargers', 'gadgets'],
  speakers: ['headphones', 'airpods', 'aux-cables', 'flash-memory', 'batteries'],
  'phone-cases': ['screen-protector', 'cables-chargers', 'holders', 'airpods', 'powerbank'],
  'screen-protector': ['phone-cases', 'phone-cables', 'cables-chargers', 'holders', 'gadgets'],
  smartwatch: ['airpods', 'headphones', 'powerbank', 'cables-chargers', 'gadgets'],
  powerbank: ['cables-chargers', 'phone-cables', 'car-chargers', 'smartwatch', 'gadgets'],
  'flash-memory': ['adapters-hubs', 'computer-accessories', 'phone-cables', 'speakers', 'gaming'],
  'car-chargers': ['holders', 'phone-cables', 'aux-cables', 'powerbank', 'cables-chargers'],
  'multi-chargers': ['cables-chargers', 'computer-accessories', 'hdmi-cables', 'adapters-hubs', 'gadgets'],
  'adapters-hubs': ['flash-memory', 'computer-accessories', 'hdmi-cables', 'aux-cables', 'phone-cables'],
  'computer-accessories': ['gaming', 'adapters-hubs', 'flash-memory', 'hdmi-cables', 'multi-chargers'],
  'aux-cables': ['speakers', 'headphones', 'car-chargers', 'adapters-hubs', 'holders'],
  'hdmi-cables': ['adapters-hubs', 'computer-accessories', 'gaming', 'multi-chargers', 'speakers'],
  batteries: ['gadgets', 'computer-accessories', 'multi-chargers', 'speakers', 'gaming'],
  gadgets: ['smartwatch', 'holders', 'powerbank', 'multi-chargers', 'batteries'],
  gaming: ['computer-accessories', 'headphones', 'hdmi-cables', 'adapters-hubs', 'multi-chargers'],
};

/** Top high-intent categories surfaced in sitewide footer & homepage quick-hubs. */
export const TOP_SEO_CATEGORY_SLUGS = [
  'cables-chargers',
  'phone-cables',
  'headphones',
  'airpods',
  'powerbank',
  'smartwatch',
  'holders',
  'flash-memory',
  'speakers',
  'adapters-hubs',
  'car-chargers',
  'multi-chargers',
] as const;

/** Top searched retail brands surfaced in sitewide footer & brand peer widgets. */
export const TOP_SEO_BRAND_IDS = [
  'samsung',
  'apple',
  'xiaomi',
  'ldnio',
  'celebrat',
  'hiska',
  'ultrasur',
  'earldom',
  'proone',
  'mcdodo',
  'grand',
  'sandisk',
  'xo',
  'philips',
] as const;

/** Clamps a meta description on a clean word boundary without mid-word truncation (fits <920px Persian SERP). */
export function clampMetaDescription(text: string, maxChars = 136): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  const sliced = cleaned.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxChars * 0.65 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[،؛.,\-–—\s]+$/u, '')}…`;
}

/** Clamps an SEO page title (excluding the layout ` | تکنو خان` suffix) to stay under 58 chars / 580px. */
export function clampMetaTitle(text: string, maxChars = 46): string {
  const cleaned = text.replace(/\s+/g, ' ').replace(/\s*\|\s*تکنو\s*خان\s*$/u, '').trim();
  if (cleaned.length <= maxChars) return cleaned;
  const sliced = cleaned.slice(0, maxChars - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxChars * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return base.replace(/[،؛.,|\-–—\s]+$/u, '');
}

/** Returns complementary sibling StoreCategory objects for horizontal hub cross-linking. */
export function getRelatedCategoriesForSlug(slug: string, limit = 5): StoreCategory[] {
  const configured = CATEGORY_CLUSTER_LINKS[slug] ?? TOP_SEO_CATEGORY_SLUGS;
  const result: StoreCategory[] = [];
  for (const targetSlug of configured) {
    if (targetSlug === slug) continue;
    const found = findStoreCategory(targetSlug);
    if (found && !result.some((c) => c.slug === found.slug)) {
      result.push(found);
      if (result.length >= limit) break;
    }
  }
  if (result.length < limit) {
    for (const fallback of STORE_CATEGORIES) {
      if (fallback.slug !== slug && !result.some((c) => c.slug === fallback.slug)) {
        result.push(fallback);
        if (result.length >= limit) break;
      }
    }
  }
  return result;
}

/** Extracts canonical StoreBrand hubs represented inside a product list, ordered by frequency. */
export function extractActiveBrandsFromProducts(products: Product[], limit = 8): Array<{ brand: StoreBrand; count: number }> {
  const counts = new Map<string, { brand: StoreBrand; count: number }>();
  for (const product of products) {
    if (!product.brand) continue;
    const known = findStoreBrand(product.brand);
    if (!known) continue;
    const existing = counts.get(known.id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(known.id, { brand: known, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Extracts canonical StoreCategory hubs represented inside a brand's or article's product list. */
export function extractActiveCategoriesFromProducts(products: Product[], limit = 8): Array<{ category: StoreCategory; count: number }> {
  const counts = new Map<string, { category: StoreCategory; count: number }>();
  for (const product of products) {
    const tax = categoryForRawName(product.category) ?? findStoreCategory(product.category);
    if (!tax) continue;
    const existing = counts.get(tax.slug);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(tax.slug, { category: tax, count: 1 });
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Returns peer StoreBrands for brand-to-brand discovery without self-linking. */
export function getPeerBrands(currentBrandId: string, limit = 8): StoreBrand[] {
  const preferred = TOP_SEO_BRAND_IDS
    .map((id) => findStoreBrand(id))
    .filter((b): b is StoreBrand => Boolean(b && b.id !== currentBrandId));
  if (preferred.length >= limit) return preferred.slice(0, limit);

  for (const b of STORE_BRANDS) {
    if (b.id !== currentBrandId && !preferred.some((item) => item.id === b.id)) {
      preferred.push(b);
      if (preferred.length >= limit) break;
    }
  }
  return preferred;
}

/** Matches canonical StoreBrands mentioned in an article's title, excerpt, tags, or related products. */
export function matchBrandsForArticle(
  textParts: Array<string | undefined | null>,
  relatedProducts: Product[] = [],
  limit = 6
): StoreBrand[] {
  const found: StoreBrand[] = [];
  const pushUnique = (brand: StoreBrand | undefined) => {
    if (brand && !found.some((b) => b.id === brand.id)) {
      found.push(brand);
    }
  };

  for (const item of extractActiveBrandsFromProducts(relatedProducts, limit)) {
    pushUnique(item.brand);
  }

  const normalizedHaystack = normalizeTaxonomyText(textParts.filter(Boolean).join(' '));
  if (normalizedHaystack) {
    for (const brand of STORE_BRANDS) {
      if (found.length >= limit) break;
      const hit = [brand.name, brand.nameFa, ...brand.aliases].some((alias) => {
        const norm = normalizeTaxonomyText(alias);
        return norm.length >= 2 && normalizedHaystack.includes(norm);
      });
      if (hit) pushUnique(brand);
    }
  }

  return found.slice(0, limit);
}

/** Matches canonical StoreCategories relevant to an article's title, tags, or related products. */
export function matchCategoriesForArticle(
  textParts: Array<string | undefined | null>,
  relatedProducts: Product[] = [],
  primarySlug?: string,
  limit = 4
): StoreCategory[] {
  const found: StoreCategory[] = [];
  const pushUnique = (cat: StoreCategory | undefined) => {
    if (cat && !found.some((c) => c.slug === cat.slug)) {
      found.push(cat);
    }
  };

  if (primarySlug) pushUnique(findStoreCategory(primarySlug));

  for (const item of extractActiveCategoriesFromProducts(relatedProducts, limit)) {
    pushUnique(item.category);
  }

  const normalizedHaystack = normalizeTaxonomyText(textParts.filter(Boolean).join(' '));
  if (normalizedHaystack) {
    for (const cat of STORE_CATEGORIES) {
      if (found.length >= limit) break;
      const hit = [cat.name, ...cat.keywords].some((kw) => {
        const norm = normalizeTaxonomyText(kw);
        return norm.length >= 3 && normalizedHaystack.includes(norm);
      });
      if (hit) pushUnique(cat);
    }
  }

  if (found.length === 1) {
    for (const sibling of getRelatedCategoriesForSlug(found[0]!.slug, limit - 1)) {
      pushUnique(sibling);
    }
  }

  return found.slice(0, limit);
}

/**
 * Builds factual, visibly-rendered FAQ items for canonical category landing pages.
 * Only pair with `faqJsonLd` when these exact items are rendered in the page HTML.
 */
export function buildCategoryFaqItems(
  category: StoreCategory,
  activeBrandNames: string[],
  totalCount: number
): FaqItem[] {
  const brandsSentence =
    activeBrandNames.length > 0
      ? `برندهای معتبر موجود در این بخش شامل ${activeBrandNames.slice(0, 5).join('، ')} هستند.`
      : 'مدل‌های موجود از برندهای معتبر لوازم جانبی دیجیتال انتخاب شده‌اند.';
  const countSentence =
    totalCount > 0
      ? `در حال حاضر ${toPersianDigits(totalCount)} مدل در دسته ${category.name} با قیمت و موجودی به‌روز لیست شده است.`
      : `موجودی و قیمت مدل‌های دسته ${category.name} به‌صورت روزانه به‌روزرسانی می‌شود.`;
  const freeThresholdToman = toPersianDigits(SHIPPING.freeThreshold.toLocaleString('en-US'));

  return [
    {
      id: `faq-${category.slug}-authenticity`,
      category: 'اصالت و گارانتی',
      question: `آیا محصولات دسته ${category.name} در تکنو خان اورجینال و دارای ضمانت هستند؟`,
      answer: `بله؛ تمامی کالاهای دسته ${category.name} در تکنو خان با تضمین اصالت و سلامت فیزیکی کالا و مهلت ۷ روزه بررسی فنی عرضه می‌شوند. ${brandsSentence}`,
    },
    {
      id: `faq-${category.slug}-selection`,
      category: 'راهنمای انتخاب',
      question: `در خرید ${category.name} به چه مشخصاتی توجه کنیم؟`,
      answer: `${category.description} ${countSentence} پیشنهاد می‌شود پیش از ثبت سفارش، فیلتر برند، بازه قیمت و جدول مشخصات فنی هر محصول را با دستگاه خود تطبیق دهید.`,
    },
    {
      id: `faq-${category.slug}-shipping`,
      category: 'ارسال و تحویل',
      question: `شرایط و زمان ارسال سفارش‌های ${category.name} چگونه است؟`,
      answer: `سفارش‌ها با بسته‌بندی ایمن و کد رهگیری آنلاین طی ${SHIPPING.estimate} به سراسر ایران ارسال می‌شوند و سفارش‌های بالای ${freeThresholdToman} تومان شامل ارسال رایگان هستند.`,
    },
  ];
}

/**
 * Builds factual, visibly-rendered FAQ items for canonical brand landing pages.
 */
export function buildBrandFaqItems(
  brand: { id: string; name: string; nameFa: string; country?: string },
  activeCategoryNames: string[],
  totalCount: number
): FaqItem[] {
  const categoriesText =
    activeCategoryNames.length > 0
      ? `محصولات این برند در دسته‌های ${activeCategoryNames.slice(0, 5).join('، ')} قابل فیلتر و مقایسه هستند.`
      : `تنوع محصولات ${brand.nameFa} در بخش‌های مختلف لوازم جانبی دیجیتال عرضه می‌شود.`;
  const countText =
    totalCount > 0
      ? `هم‌اکنون ${toPersianDigits(totalCount)} کالای فعال از برند ${brand.nameFa} (${brand.name}) در فروشگاه لیست شده است.`
      : `موجودی کالاهای برند ${brand.nameFa} (${brand.name}) به‌طور خودکار با انبار همگام‌سازی می‌شود.`;

  return [
    {
      id: `faq-brand-${brand.id}-original`,
      category: 'اصالت برند',
      question: `چگونه از اصالت محصولات برند ${brand.nameFa} (${brand.name}) مطمئن شویم؟`,
      answer: `تمامی کالاهای برند ${brand.nameFa} در تکنو خان با کد کالای مشخص، تضمین اصالت و سلامت فیزیکی و مهلت ۷ روزه بازگشت عرضه می‌شوند تا خریدار از اورجینال بودن محصول اطمینان کامل داشته باشد.`,
    },
    {
      id: `faq-brand-${brand.id}-catalog`,
      category: 'تنوع محصولات',
      question: `چه دسته‌بندی‌هایی از برند ${brand.nameFa} در تکنو خان موجود است؟`,
      answer: `${countText} ${categoriesText}`,
    },
  ];
}
