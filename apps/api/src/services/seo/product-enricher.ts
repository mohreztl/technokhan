import type { ProductSpecification } from '@technokhan/shared';
import {
  categoryForRawName,
  cleanPersianText,
  detectBrandId,
  findStoreBrand,
  toEnglishDigits,
  toPersianDigits,
} from '@technokhan/shared';
import { stripHtmlToText } from './html-blocks';

export const SEPIDAR_PLACEHOLDER_FRAGMENT = 'نرم‌افزار حسابداری';

export interface EnrichableProductInput {
  id: string;
  slug: string | null;
  sku: string | null;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  shortDescription: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoLocked?: boolean;
  category: string;
  brand: string | null;
  price: number;
  discountPrice?: number | null;
  stock: number;
  images: string[];
  specifications?: unknown;
  features?: string[];
  tags?: string[];
  isActive: boolean;
}

export interface ProductEnrichmentResult {
  name: string;
  shortDescription: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  brand: string | null;
  specifications: ProductSpecification[];
  features: string[];
  tags: string[];
  seoScore: number;
  issues: string[];
  shouldActivate: boolean;
  changed: boolean;
}

interface ExtractedSpecs {
  brandId: string | null;
  brandName: string | null;
  brandNameFa: string | null;
  modelCode: string | null;
  wattage: string | null;
  batteryMah: string | null;
  storageGb: string | null;
  connector: string | null;
  cableLength: string | null;
  material: string | null;
  compatibility: string[];
  highlights: string[];
}

export function isSepidarPlaceholderDescription(desc: string | null | undefined): boolean {
  if (!desc) return true;
  return desc.includes(SEPIDAR_PLACEHOLDER_FRAGMENT) || desc.includes('در انتظار تکمیل توضیحات');
}

function cleanDisplayProductName(raw: string): string {
  return cleanPersianText(raw)
    .replace(/\s*\(\s*\)\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractTechnicalAttributes(product: EnrichableProductInput): ExtractedSpecs {
  const cleanName = cleanDisplayProductName(product.name);
  const normDigits = toEnglishDigits(`${cleanName} ${product.nameEn || ''}`);
  const lower = normDigits.toLowerCase();

  // 1. Brand detection (dictionary first, then explicit "برند X" pattern)
  const detectedId =
    (product.brand ? detectBrandId(product.brand) : null) ??
    detectBrandId(cleanName, product.nameEn);
  const storeBrand = detectedId
    ? findStoreBrand(detectedId)
    : product.brand
      ? findStoreBrand(product.brand)
      : undefined;

  let brandName = storeBrand?.name ?? (product.brand ? cleanPersianText(product.brand) : null);
  let brandNameFa = storeBrand?.nameFa ?? brandName;

  if (!brandName) {
    const explicitBrand = /برند\s+([A-Za-z0-9\u0600-\u06ff]+(?:\s+[A-Za-z0-9]+)?)/i.exec(cleanName);
    if (explicitBrand?.[1]) {
      const candidate = explicitBrand[1].replace(/\b(مدل|طرح|سری)\b.*/i, '').trim();
      if (candidate.length >= 2 && candidate.length <= 24) {
        brandName = candidate;
        brandNameFa = candidate;
      }
    }
  }

  // 2. Model extraction
  let modelCode: string | null = null;
  const explicitModel = /مدل\s*\(?([A-Za-z0-9][A-Za-z0-9\-_.\s/]{1,22})\)?/i.exec(normDigits);
  if (explicitModel?.[1]) {
    modelCode = explicitModel[1]
      .replace(/\b(برند|قابلیت|دارای|ظرفیت|با|سفید|مشکی)\b.*/i, '')
      .replace(/[()]/g, '')
      .trim();
  }
  if (!modelCode) {
    const tokenModel = /\b([A-Z]{1,5}[-_ ]?\d{2,5}[A-Z0-9\-]*)\b/.exec(normDigits);
    if (tokenModel?.[1] && !/^(USB\s*[23]|10000|20000|30000)/i.test(tokenModel[1])) {
      modelCode = tokenModel[1].trim();
    }
  }

  // 3. Power / Wattage
  let wattage: string | null = null;
  const wattMatch = /(\d{1,3}(?:\.\d)?)\s*(?:وات|w\b|watt)/i.exec(normDigits);
  if (wattMatch?.[1]) {
    wattage = `${toPersianDigits(wattMatch[1])} وات`;
  }

  // 4. Battery capacity (mAh)
  let batteryMah: string | null = null;
  const mahExplicit = /(\d{1,2})[.,]?000\s*(?:هزار\s*)?(?:میلی|mah)/i.exec(normDigits);
  const mahShort = /(\d{1,2})\s*هزار\s*میلی/i.exec(normDigits);
  const mahFiveK = /\b(5000)\s*(?:میلی|mah)/i.exec(normDigits);
  if (mahExplicit?.[1]) {
    batteryMah = `${toPersianDigits(String(Number(mahExplicit[1]) * 1000))} میلی‌آمپرساعت`;
  } else if (mahShort?.[1]) {
    batteryMah = `${toPersianDigits(String(Number(mahShort[1]) * 1000))} میلی‌آمپرساعت`;
  } else if (mahFiveK?.[1]) {
    batteryMah = '۵۰۰۰ میلی‌آمپرساعت';
  }

  // 5. Flash / Memory storage (GB/TB)
  let storageGb: string | null = null;
  const gbMatch = /\b(8|16|32|64|128|256|512)\s*(?:گیگ|گیگابایت|gb\b)/i.exec(
    `${normDigits} ${toEnglishDigits(cleanPersianText(product.category))}`
  );
  if (gbMatch?.[1]) {
    storageGb = `${toPersianDigits(gbMatch[1])} گیگابایت`;
  }

  // 6. Connector / Interface
  const connectors: string[] = [];
  if (/\bc\.c\b|دوسر\s*تایپ\s*سی|دو\s*سر\s*تایپ\s*سی|type-?c\s*to\s*type-?c/i.test(lower)) {
    connectors.push('دوسر تایپ‌سی (USB-C to USB-C)');
  } else if (/\bc\.i\b|\bc\s*l\b|تایپ\s*سی\s*به\s*لایتنینگ|تایپ\s*سی\s*به\s*آیفون/i.test(lower)) {
    connectors.push('تایپ‌سی به لایتنینگ (Type-C to Lightning)');
  } else {
    if (/تایپ\s*سی|type-?c|usb-?c/i.test(lower)) connectors.push('تایپ‌سی (USB Type-C)');
    if (/لایتنینگ|lightning|آیفونی|کابل\s*آیفون/i.test(lower)) connectors.push('لایتنینگ (Lightning)');
    if (/میکرو|micro\s*usb|اندرویدی/i.test(lower)) connectors.push('میکرو USB');
  }
  if (/usb\s*3\.[012]/i.test(lower)) connectors.push('USB 3.1 / پرسرعت');
  else if (/usb\s*2\.0/i.test(lower)) connectors.push('USB 2.0');
  if (/\bhdmi\b/i.test(lower)) connectors.push('درگاه HDMI دیجیتال');
  if (/\baux\b|ایوایکس|سوکت\s*سوزنی|سوزنی|3\.5/i.test(lower)) connectors.push('جک ۳.۵ میلی‌متری صدا (AUX)');
  if (/\botg\b/i.test(lower)) connectors.push('پشتیبانی از OTG');
  if (/بلوتوث|بی\s*سیم|بیسیم|wireless|tws|ایرپاد/i.test(lower)) connectors.push('اتصال بی‌سیم بلوتوث');
  const connector = connectors.length > 0 ? connectors.join(' / ') : null;

  // 7. Cable length
  let cableLength: string | null = null;
  const lenMatch = /(\d+(?:\.\d+)?)\s*متر(?:ی)?/.exec(normDigits);
  if (lenMatch?.[1]) {
    cableLength = `${toPersianDigits(lenMatch[1])} متر`;
  }

  // 8. Build material
  let material: string | null = null;
  if (/کنفی/.test(cleanName)) material = 'روکش کنفی بافته‌شده مقاوم';
  else if (/برزنتی/.test(cleanName)) material = 'روکش برزنتی ضدگره';
  else if (/فلزی|آلومینیوم/.test(cleanName)) material = 'بدنه فلزی مستحکم';
  else if (/سیلیکون/.test(cleanName)) material = 'روکش سیلیکونی نرم و منعطف';
  else if (/شفاف|\bpvc\b/i.test(lower)) material = 'پلیمر شفاف مقاوم (PVC/PC)';

  // 9. Compatibility
  const compatibility: string[] = [];
  if (/آیفون|اپل|iphone|لایتنینگ|مگ\s*سیف|magsafe|\bc\.i\b/i.test(lower)) compatibility.push('گوشی‌های آیفون (Apple)');
  if (/سامسونگ|samsung|\bs2[0-9]\b/i.test(lower)) compatibility.push('گوشی‌های سامسونگ');
  if (/شیائومی|xiaomi|\bmi\b|ردمی/i.test(lower)) compatibility.push('گوشی‌های شیائومی');
  if (/تایپ\s*سی|اندروید|پاور\s*بانک|شارژر|هولدر|هندزفری|ایرپاد|اسپیکر/i.test(lower) && compatibility.length === 0) {
    compatibility.push('انواع گوشی‌های هوشمند اندروید و iOS');
  }
  if (/لپ\s*تاپ|کامپیوتر|موس|کیبورد|صفحه\s*کلید|هاب|فلش|\bhdmi\b/i.test(lower)) {
    compatibility.push('کامپیوتر، لپ‌تاپ و سیستم‌های دسکتاپ');
  }

  // 10. Functional highlights
  const highlights: string[] = [];
  if (/فست\s*شارژ|fast\s*charge|\bpd\b|شارژ\s*سریع/i.test(lower)) highlights.push('پشتیبانی از فناوری شارژ سریع (Fast Charge / PD)');
  if (/\bgan\b/i.test(lower)) highlights.push('فناوری نیمه‌هادی GaN با ابعاد فشرده و حرارت کمتر');
  if (/\banc\b|نویز\s*کنسل/i.test(lower)) highlights.push('مجهز به قابلیت حذف نویز محیط (ANC)');
  if (/مگ\s*سیف|magsafe|مگنتی/i.test(lower)) highlights.push('اتصال مغناطیسی ایمن (MagSafe / مگنتی)');
  if (/کنترل\s*دما/.test(cleanName)) highlights.push('مجهز به تراشه هوشمند کنترل دما و محافظت باتری');
  if (/\bled\b|نمایشگر/i.test(lower)) highlights.push('دارای نشانگر یا نمایشگر LED وضعیت عملکرد');
  if (/دو\s*خروجی|دو\s*پورت/.test(cleanName)) highlights.push('دارای دو درگاه خروجی برای شارژ هم‌زمان');
  if (/تایمر\s*دار/.test(cleanName)) highlights.push('مجهز به تایمر قطع خودکار جریان برق');
  if (/آلکالاین|alkaline/i.test(lower)) highlights.push('فناوری آلکالاین با ماندگاری طولانی و ضدنشت');

  return {
    brandId: storeBrand?.id ?? detectedId,
    brandName,
    brandNameFa,
    modelCode,
    wattage,
    batteryMah,
    storageGb,
    connector,
    cableLength,
    material,
    compatibility,
    highlights,
  };
}

function parseExistingSpecs(raw: unknown): ProductSpecification[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { label: string; value: string } =>
        Boolean(item && typeof item === 'object' && 'label' in item && 'value' in item)
    )
    .map((item) => ({
      label: cleanPersianText(String(item.label)),
      value: cleanPersianText(String(item.value)),
    }))
    .filter((item) => item.label && item.value);
}

function buildSpecifications(
  product: EnrichableProductInput,
  extracted: ExtractedSpecs,
  categoryName: string
): ProductSpecification[] {
  const existing = parseExistingSpecs(product.specifications);
  const byLabel = new Map<string, string>();
  for (const spec of existing) byLabel.set(spec.label, spec.value);

  const put = (label: string, value: string | null | undefined) => {
    if (value && !byLabel.has(label)) byLabel.set(label, value);
  };

  put('دسته‌بندی', categoryName);
  if (extracted.brandNameFa) {
    put(
      'برند',
      extracted.brandName && extracted.brandName.toLowerCase() !== extracted.brandNameFa.toLowerCase()
        ? `${extracted.brandNameFa} (${extracted.brandName})`
        : extracted.brandNameFa
    );
  }
  put('مدل', extracted.modelCode);
  put('توان خروجی', extracted.wattage);
  put('ظرفیت باتری', extracted.batteryMah);
  put('ظرفیت حافظه', extracted.storageGb);
  put('نوع رابط و اتصال', extracted.connector);
  put('طول کابل', extracted.cableLength);
  put('جنس بدنه / روکش', extracted.material);
  if (extracted.compatibility.length > 0) {
    put('سازگاری', extracted.compatibility.join('، '));
  }
  if (product.sku) {
    put('کد کالا (SKU)', product.sku);
  }
  put('اصالت و سلامت کالا', 'تضمین اصالت و سلامت فیزیکی تکنو خان');

  return [...byLabel.entries()].map(([label, value]) => ({ label, value }));
}

function truncateAtWord(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace >= Math.floor(maxLen * 0.65) ? cut.slice(0, lastSpace) : cut).trim();
}

function buildSeoTitle(cleanName: string, extracted: ExtractedSpecs, categoryName: string): string {
  // Keep under ~64 chars on a clean word boundary while always preserving purchase intent ("خرید ...")
  let base = cleanName.startsWith('خرید ') ? cleanName : `خرید ${cleanName}`;
  if (
    extracted.brandNameFa &&
    !cleanName.includes(extracted.brandNameFa) &&
    (!extracted.brandName || !cleanName.toLowerCase().includes(extracted.brandName.toLowerCase()))
  ) {
    base += ` ${extracted.brandNameFa}`;
  }
  if (base.length > 64) {
    base = truncateAtWord(base, 64);
  }
  if (base.length < 22) {
    base = `${base} | ${categoryName} اورجینال`;
  }
  return base;
}

function buildMetaDescription(
  cleanName: string,
  extracted: ExtractedSpecs,
  categoryName: string
): string {
  const specBits = [
    extracted.wattage ? `توان ${extracted.wattage}` : null,
    extracted.batteryMah ? `ظرفیت ${extracted.batteryMah}` : null,
    extracted.storageGb ? `حافظه ${extracted.storageGb}` : null,
    extracted.connector,
    extracted.material,
  ].filter(Boolean);

  const specPhrase = specBits.length > 0 ? ` با ${specBits.slice(0, 2).join(' و ')}` : '';
  const brandPhrase = extracted.brandNameFa ? ` از برند ${extracted.brandNameFa}` : ` در دسته ${categoryName}`;

  let meta = `خرید ${cleanName}${brandPhrase}${specPhrase} با تضمین اصالت کالا، قیمت به‌روز و ارسال سریع به سراسر ایران از فروشگاه تکنو خان.`;
  if (meta.length > 158) {
    meta = `خرید ${cleanName}${specPhrase} با ضمانت اصالت، بررسی مشخصات فنی و ارسال سریع از تکنو خان.`;
  }
  if (meta.length > 160) {
    meta = `${meta.slice(0, 157).trim()}...`;
  }
  return meta;
}

function buildRichDescription(
  cleanName: string,
  extracted: ExtractedSpecs,
  categoryName: string,
  categoryDescription: string | undefined,
  sku: string | null
): string {
  const paragraphs: string[] = [];

  const brandIntro = extracted.brandNameFa
    ? `تولیدشده توسط برند ${extracted.brandNameFa}${extracted.brandName && extracted.brandName !== extracted.brandNameFa ? ` (${extracted.brandName})` : ''}`
    : `در گروه ${categoryName}`;
  const modelIntro = extracted.modelCode ? ` با شناسه مدل ${extracted.modelCode}` : '';

  paragraphs.push(
    `${cleanName}${modelIntro} یکی از گزینه‌های کاربردی و استاندارد ${brandIntro} در فروشگاه تکنو خان است که برای استفاده روزمره پایدار، ایمن و طولانی‌مدت طراحی شده است.`
  );

  const techDetails: string[] = [];
  if (extracted.wattage) techDetails.push(`توان خروجی ${extracted.wattage} برای انتقال انرژی پایدار و استاندارد`);
  if (extracted.batteryMah) techDetails.push(`ظرفیت اسمی ${extracted.batteryMah} مناسب استفاده در سفر و خارج از محل کار`);
  if (extracted.storageGb) techDetails.push(`ظرفیت ذخیره‌سازی ${extracted.storageGb} برای نگهداری و جابه‌جایی سریع فایل‌ها`);
  if (extracted.connector) techDetails.push(`رابط اتصال ${extracted.connector}`);
  if (extracted.cableLength) techDetails.push(`طول استاندارد ${extracted.cableLength} برای آزادی عمل مناسب هنگام اتصال`);
  if (extracted.material) techDetails.push(`ساختار بدنه با ${extracted.material} برای مقاومت بیشتر در برابر استهلاک روزمره`);
  techDetails.push(...extracted.highlights);

  if (techDetails.length > 0) {
    paragraphs.push(`ویژگی‌های فنی برجسته این محصول عبارت‌اند از: ${techDetails.join('، ')}.`);
  } else if (categoryDescription) {
    paragraphs.push(categoryDescription);
  }

  if (extracted.compatibility.length > 0) {
    paragraphs.push(
      `از نظر سازگاری، این کالا با ${extracted.compatibility.join(' و ')} کاملاً هماهنگ است و بدون افت عملکرد یا آسیب به مدار دستگاه قابل استفاده خواهد بود.`
    );
  }

  paragraphs.push(
    `این محصول${sku ? ` (کد کالا: ${sku})` : ''} در تکنو خان با تضمین سلامت فیزیکی، بررسی اصالت پیش از ارسال و بسته‌بندی ایمن به سراسر کشور عرضه می‌شود.`
  );

  return paragraphs.join('\n\n');
}

function buildFeaturesAndTags(
  cleanName: string,
  extracted: ExtractedSpecs,
  categoryName: string,
  categoryKeywords: string[],
  existingFeatures: string[] = [],
  existingTags: string[] = []
): { features: string[]; tags: string[] } {
  const featureSet = new Set<string>(existingFeatures.map(cleanPersianText).filter(Boolean));
  for (const h of extracted.highlights) featureSet.add(h);
  if (extracted.wattage) featureSet.add(`توان خروجی: ${extracted.wattage}`);
  if (extracted.batteryMah) featureSet.add(`ظرفیت: ${extracted.batteryMah}`);
  if (extracted.storageGb) featureSet.add(`حافظه: ${extracted.storageGb}`);
  if (extracted.connector) featureSet.add(`رابط: ${extracted.connector}`);
  if (extracted.material) featureSet.add(extracted.material);
  if (featureSet.size < 2) {
    featureSet.add('تضمین اصالت و سلامت فیزیکی کالا');
    featureSet.add(`طراحی استاندارد در رده ${categoryName}`);
  }

  const tagSet = new Set<string>(
    existingTags
      .map(cleanPersianText)
      .filter((t) => t.length >= 2 && !/^\d{6,}$/.test(toEnglishDigits(t)))
  );
  tagSet.add(categoryName);
  for (const kw of categoryKeywords.slice(0, 3)) tagSet.add(kw);
  if (extracted.brandNameFa) tagSet.add(extracted.brandNameFa);
  if (extracted.brandName && extracted.brandName !== extracted.brandNameFa) tagSet.add(extracted.brandName);
  if (extracted.wattage) tagSet.add(`شارژر ${extracted.wattage}`);
  if (extracted.storageGb) tagSet.add(`${categoryName.split(' ')[0]} ${extracted.storageGb}`);
  if (cleanName.split(/\s+/).length >= 2) {
    tagSet.add(cleanName.split(/\s+/).slice(0, 2).join(' '));
  }

  return {
    features: [...featureSet].slice(0, 6),
    tags: [...tagSet].slice(0, 10),
  };
}

export function scoreProductSeo(input: {
  slug: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  description: string;
  brand: string | null;
  canonicalCategory: boolean;
  specCount: number;
  tagCount: number;
  imageCount: number;
  price: number;
}): { score: number; issues: string[] } {
  let score = 0;
  const issues: string[] = [];

  if (input.slug && input.slug.length >= 2) score += 10;
  else issues.push('اسلاگ اختصاصی تنظیم نشده است');

  if (input.seoTitle && input.seoTitle.length >= 18 && input.seoTitle.length <= 75) score += 15;
  else issues.push('عنوان سئو (SEO Title) استاندارد نیست');

  if (input.seoDescription && input.seoDescription.length >= 90 && input.seoDescription.length <= 170) score += 15;
  else issues.push('متا دیسکریپشن خارج از بازه بهینه ۹۰ تا ۱۶۰ کاراکتر است');

  if (!isSepidarPlaceholderDescription(input.description) && stripHtmlToText(input.description).length >= 140) {
    score += 20;
  } else {
    issues.push('توضیحات محصول پیش‌فرض سپیدار یا کوتاه‌تر از ۱۴۰ کاراکتر است');
  }

  if (input.specCount >= 4) score += 15;
  else issues.push('جدول مشخصات فنی کمتر از ۴ ویژگی دارد');

  if (input.canonicalCategory) score += 10;
  else issues.push('دسته‌بندی به تکسونومی استاندارد نگاشت نشده است');

  if (input.brand) score += 5;
  else issues.push('برند محصول مشخص نیست');

  if (input.tagCount >= 3) score += 5;
  else issues.push('تگ‌های مرتبط کمتر از ۳ مورد است');

  if (input.imageCount >= 1) score += 5;
  else issues.push('تصویر محصول موجود نیست');

  if (input.price <= 0) {
    issues.push('قیمت معتبر ثبت نشده است');
  }

  return { score: Math.min(100, score), issues };
}

/**
 * Deterministic, rule-based Persian e-commerce SEO enricher.
 * Safely enriches active products and Sepidar drafts without external LLM calls.
 */
export function enrichProductRecord(
  product: EnrichableProductInput,
  options: { minValidPrice?: number; autoActivateReadyDrafts?: boolean } = {}
): ProductEnrichmentResult {
  const minValidPrice = options.minValidPrice ?? 1_000;
  const autoActivate = options.autoActivateReadyDrafts ?? true;

  const cleanName = cleanDisplayProductName(product.name);
  const taxCategory = categoryForRawName(product.category);
  const categoryName = taxCategory?.name ?? cleanPersianText(product.category);

  const extracted = extractTechnicalAttributes(product);
  const resolvedBrand = extracted.brandName ?? (product.brand ? cleanPersianText(product.brand) : null);

  const specifications = buildSpecifications(product, extracted, categoryName);
  const { features, tags } = buildFeaturesAndTags(
    cleanName,
    extracted,
    categoryName,
    taxCategory?.keywords ?? [],
    product.features ?? [],
    product.tags ?? []
  );

  const generatedSeoTitle = buildSeoTitle(cleanName, extracted, categoryName);
  const generatedSeoDesc = buildMetaDescription(cleanName, extracted, categoryName);

  const seoTitle =
    product.seoLocked && product.seoTitle ? product.seoTitle : product.seoTitle || generatedSeoTitle;
  const seoDescription =
    product.seoLocked && product.seoDescription
      ? product.seoDescription
      : product.seoDescription || generatedSeoDesc;

  const existingShort = product.shortDescription ? cleanPersianText(product.shortDescription) : '';
  const shortDescription =
    existingShort.length >= 60 && !isSepidarPlaceholderDescription(existingShort)
      ? existingShort
      : generatedSeoDesc;

  const existingCleanDesc = cleanPersianText(product.description || '');
  const needsRichDescription =
    isSepidarPlaceholderDescription(product.description) ||
    stripHtmlToText(existingCleanDesc).length < 95;

  const description = needsRichDescription
    ? buildRichDescription(cleanName, extracted, categoryName, taxCategory?.description, product.sku)
    : existingCleanDesc;

  const { score, issues } = scoreProductSeo({
    slug: product.slug,
    seoTitle,
    seoDescription,
    description,
    brand: resolvedBrand,
    canonicalCategory: Boolean(taxCategory),
    specCount: specifications.length,
    tagCount: tags.length,
    imageCount: product.images?.length ?? 0,
    price: product.price,
  });

  // Auto-activate Sepidar drafts ONLY when in stock, priced, have real images, and pass the SEO quality gate
  const shouldActivate =
    !product.isActive &&
    autoActivate &&
    product.stock > 0 &&
    product.price >= minValidPrice &&
    (product.images?.length ?? 0) > 0 &&
    score >= 75;

  const existingSpecs = parseExistingSpecs(product.specifications);
  const changed =
    cleanName !== product.name ||
    shortDescription !== (product.shortDescription ?? '') ||
    description !== product.description ||
    seoTitle !== (product.seoTitle ?? '') ||
    seoDescription !== (product.seoDescription ?? '') ||
    (resolvedBrand ?? null) !== (product.brand ?? null) ||
    specifications.length !== existingSpecs.length ||
    tags.length !== (product.tags?.length ?? 0) ||
    features.length !== (product.features?.length ?? 0) ||
    shouldActivate;

  return {
    name: product.seoLocked ? product.name : cleanName,
    shortDescription,
    description,
    seoTitle,
    seoDescription,
    brand: resolvedBrand,
    specifications,
    features,
    tags,
    seoScore: score,
    issues,
    shouldActivate,
    changed,
  };
}
