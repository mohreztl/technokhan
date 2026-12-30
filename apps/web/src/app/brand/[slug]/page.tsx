import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, Award, BookOpen, ChevronDown, HelpCircle, Layers } from 'lucide-react';
import { STORE_BRANDS, findStoreBrand, toPersianDigits } from '@technokhan/shared';
import { ShopClient } from '@/components/storefront/shop-client';
import {
  getProducts,
  getRelatedArticlesForTopic,
  getStoreBrands,
  getStoreCategories,
  toCardProduct,
} from '@/lib/data/repository';
import { parseShopQuery, shopQueryToSearchParams, type ShopSearchParams } from '@/lib/shop-query';
import { JsonLd, brandPageJsonLd, resolveCatalogIndexation } from '@/lib/seo';
import { safeDecodeURIComponent } from '@/lib/site';
import {
  buildBrandFaqItems,
  clampMetaDescription,
  clampMetaTitle,
  extractActiveCategoriesFromProducts,
  getPeerBrands,
} from '@/lib/seo-linking';

/** GSC-driven high-intent editorial notes for brands actively drawing Google impressions/clicks. */
const BRAND_SEO_SPOTLIGHTS: Record<string, { heading: string; summary: string; highlights: string[] }> = {
  joyroom: {
    heading: 'چرا هدفون، هدست و هندزفری جوی‌روم (Joyroom) انتخاب محبوب خریداران است؟',
    summary:
      'برند جوی‌روم (Joyroom) به دلیل کیفیت ساخت بالا، بیس متعادل و دوام عالی در دسته هدفون بلوتوثی، هدست و هندزفری و لوازم جانبی موبایل یکی از پرتقاضاترین برندها در بازار ایران است. در تکنو خان محصولات اورجینال جوی‌روم با مشخصات فنی شفاف و ضمانت سلامت فیزیکی عرضه می‌شوند.',
    highlights: [
      'هدفون و هدست جوی‌روم با بلوتوث پایدار، شارژدهی طولانی و طراحی ارگونومیک برای موسیقی و مکالمه.',
      'هندزفری جوی‌روم (سیمی و بلوتوثی TWS) با میکروفون شفاف و حذف نویز محیطی.',
      'تضمین اصالت کالا، قیمت روز و ارسال سریع به تهران و سراسر ایران از تکنو خان.',
    ],
  },
  ldnio: {
    heading: 'راهنمای خرید محصولات الدینیو (LDNIO / الدیانو)؛ شارژر، کابل و چندراهی هوشمند',
    summary:
      'الدینیو (LDNIO که کاربران گاهی با املای الدیانو نیز جستجو می‌کنند) یکی از معتبرترین برندهای تخصصی شارژر دیواری، کابل فست‌شارژ ۵۰ تا ۶۵ وات، چندراهی برق محافظ‌دار، مبدل OTG و ساعت هوشمند است. سیستم محافظت هوشمند Auto-ID در شارژرهای الدینیو از باتری گوشی در برابر نوسان جریان محافظت می‌کند.',
    highlights: [
      'کابل شارژ الدینیو (مدل‌های پرفروش LS211، LC140، LC631) با روکش کنفی مقاوم و شارژ سریع واقعی.',
      'چندراهی برق و هاب هوشمند الدینیو با بدنه نسوز و پورت‌های USB-C PD.',
      'ساعت هوشمند AMOLED (SW01، SW04، SW05) و پاوربانک‌های فست‌شارژ الدینیو با نمایشگر دیجیتال.',
    ],
  },
  ultrasur: {
    heading: 'خرید محصولات اولترا سور (UltraSur)؛ کابل فست‌شارژ، شارژر فندکی و اسپیکر',
    summary:
      'برند اولترا سور (UltraSur) با تمرکز بر قیمت اقتصادی و کیفیت ساخت مطمئن در دسته کابل‌های شارژ تایپ‌سی و آیفون (سری TPE و کنفی ۱۰۰ وات)، شارژر فندکی شفاف، اسپیکر بلوتوثی قابل‌حمل و ساعت هوشمند، یکی از پرفروش‌ترین انتخاب‌های مشتریان تکنو خان است.',
    highlights: [
      'کابل‌های فست‌شارژ اولترا سور (C13C، U_C2P) با رسانایی بالا و طول عمر مناسب.',
      'اسپیکر بلوتوثی قابل‌حمل و شارژر فندکی خودرو با بدنه شفاف و تثبیت‌کننده جریان.',
      'ارسال سریع و قیمت به‌روزرسانی‌شده روزانه در فروشگاه اینترنتی تکنو خان.',
    ],
  },
  anker: {
    heading: 'محصولات اورجینال انکر (Anker)؛ استاندارد جهانی شارژ ایمن و صدا',
    summary:
      'انکر (Anker) به عنوان یکی از پیشروترین برندهای جهانی در تولید پاوربانک فست‌شارژ، آداپتور GaN، کابل مقاوم و تجهیزات صوتی Soundcore، به دلیل طول عمر بالا و فناوری محافظتی PowerIQ / MultiProtect شناخته می‌شود.',
    highlights: [
      'شارژ ایمن گوشی‌های آیفون، سامسونگ و لپ‌تاپ بدون افت سلامت باتری.',
      'طراحی فشرده، بدنه مقاوم در برابر حرارت و استانداردهای بین‌المللی ایمنی.',
    ],
  },
  yoshita: {
    heading: 'خرید شارژر، پاوربانک و کابل یوشیتا (YOSHITA) با قیمت روز',
    summary:
      'محصولات یوشیتا (YOSHITA) شامل شارژرهای فست‌شارژ، پاوربانک‌های پرظرفیت ۳۰٬۰۰۰ میلی‌آمپرساعت با توان ۳۵ وات و کابل‌های سیلیکونی مقاوم، انتخابی مطمئن برای کاربرانی است که تعادل عالی بین توان واقعی و قیمت مناسب می‌خواهند.',
    highlights: [
      'پاوربانک و شارژر یوشیتا با مدار کنترل دما و محافظ اضافه‌جریان.',
      'کابل‌های سیلیکونی ضدگره‌خوردگی برای آیفون و تایپ‌سی.',
    ],
  },
  ako: {
    heading: 'هدست، هندزفری و ساعت هوشمند آکو (AKO) با طراحی مدرن',
    summary:
      'برند آکو (AKO) با ارائه هدست و هندزفری‌های باکیفیت و ساعت‌های هوشمند مکالمه‌دار (مانند سری SW-CREST و ULTRA) تجربه‌ای روان و کاربردی با قیمت رقابتی ارائه می‌دهد.',
    highlights: [
      'هدست و هندزفری آکو با تفکیک صدای شفاف و مکالمه پایدار.',
      'ساعت هوشمند آکو با نمایشگر روشن و امکانات پایش سلامت روزانه.',
    ],
  },
  grand: {
    heading: 'ایرپاد گرند (مدل‌های Grand 33، 35 و 36) و پاوربانک فست‌شارژ گرند',
    summary:
      'محصولات برند گرند (Grand) به‌ویژه ایرپادهای مجهز به حذف نویز ANC+ENC (مدل‌های محبوب گرند ۳۵ و گرند ۳۶)، پاوربانک‌های ۲۰ هزار با کابل سرخود و کابل‌های فست‌شارژ ۶۵ وات، ترکیبی از امکانات مدرن و ارزش خرید بالا هستند.',
    highlights: [
      'ایرپاد گرند ۳۶ و ۳۵ با فناوری ANC+ENC و تا ۶ ساعت مکالمه و پخش موسیقی.',
      'پاوربانک‌های فست‌شارژ ۲۲.۵ وات و مگ‌سیف گرند با نمایشگر دیجیتال.',
    ],
  },
  icen: {
    heading: 'خرید باتری قلمی و نیم‌قلمی آلکالاین آیسن (آی سن / iCEN) اصل',
    summary:
      'باتری‌های آلکالاین آیسن (iCEN / آی سن) در دو سایز پرمصرف قلمی (AA) و نیم‌قلمی (AAA) با فناوری ضدنشت (Anti-Leak) و ماندگاری تا ۷ سال در بسته‌بندی کارخانه، بهترین انتخاب برای کنترل، ماوس، کیبورد و تجهیزات دیجیتال خانگی هستند.',
    highlights: [
      'ولتاژ پایدار ۱.۵ ولت و طول عمر چندبرابری نسبت به باتری‌های معمولی.',
      'موجود با تاریخ تولید تازه و ارسال سریع از انبار تکنو خان.',
    ],
  },
  hiska: {
    heading: 'خرید محصولات هیسکا (Hiska)؛ چندراهی برق، کیبورد گیمینگ، اسپیکر و لوازم شخصی',
    summary:
      'برند هیسکا (Hiska) تنوع کم‌نظیری از لوازم جانبی حرفه‌ای شامل چندراهی برق هوشمند (CH-5517 EU و CH-5518 EU)، کیبورد گیمینگ و اداری، دسته بازی HR 73، کابل HDMI 4K، اسپیکر بلوتوثی و لوازم مراقبت شخصی (سشوار و برس حرارتی) ارائه می‌کند.',
    highlights: [
      'کیفیت ساخت بالا، بسته‌بندی شکیل و طراحی مدرن متناسب با میز کار و خانه.',
      'موجود در فروشگاه تکنو خان همراه با تضمین اصالت و سلامت فنی.',
    ],
  },
  celebrat: {
    heading: 'خرید هندزفری، هدست و کابل شارژ سلبریت (Celebrat / سلبرات)',
    summary:
      'سلبریت (Celebrat) از محبوب‌ترین برندهای اقتصادی بازار ایران در تولید کابل شارژ آیفون و تایپ‌سی (مانند CB32)، هدست‌های بلوتوثی (A23، A31، A32)، ایرپادهای ANC و هندزفری‌های سیمی و گردنی است.',
    highlights: [
      'ارزش خرید فوق‌العاده بالا و سازگاری کامل با گوشی‌های اندروید و آیفون.',
      'موجودی به‌روز و قیمت شفاف در فروشگاه تکنو خان.',
    ],
  },
};

interface BrandPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<ShopSearchParams>;
}

export function generateStaticParams() {
  return STORE_BRANDS.map((brand) => ({ slug: brand.id }));
}

/** Brand-specific metadata indexing pure pagination while keeping faceted filters noindex. */
export async function generateMetadata({ params, searchParams }: BrandPageProps): Promise<Metadata> {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) return { title: 'برند پیدا نشد' };

  const brand = findStoreBrand(decoded);
  const basePath = brand ? `/brand/${brand.id}` : `/brand/${encodeURIComponent(decoded.toLowerCase())}`;
  const { index, canonical, page } = resolveCatalogIndexation(rawQuery, basePath);
  const pageSuffix = page > 1 ? ` — صفحه ${toPersianDigits(page)}` : '';
  const robots = {
    index,
    follow: true,
    ...(index ? { 'max-video-preview': -1, 'max-image-preview': 'large' as const, 'max-snippet': -1 } : {}),
  };

  if (!brand) {
    const { data } = await getProducts({ brands: [decoded], limit: 1 });
    if (!data.pagination?.total) return { title: 'برند پیدا نشد' };
    const description = clampMetaDescription(
      `خرید محصولات ${decoded} اورجینال از تکنو خان با تضمین اصالت، قیمت روز و ارسال سریع.`,
      122
    );
    return {
      title: clampMetaTitle(`خرید محصولات ${decoded}${pageSuffix} | قیمت روز`, 46),
      description,
      alternates: { canonical },
      robots,
      openGraph: { title: `خرید محصولات ${decoded} | تکنو خان`, description, url: canonical },
    };
  }
  const description = clampMetaDescription(
    `لیست قیمت روز و خرید محصولات ${brand.nameFa} (${brand.name}) اورجینال با تضمین سلامت از تکنو خان.`,
    122
  );
  const title = clampMetaTitle(`خرید محصولات ${brand.nameFa} (${brand.name})${pageSuffix}`, 46);
  return {
    title,
    description,
    keywords: [`خرید ${brand.nameFa}`, `محصولات ${brand.name}`, `نمایندگی ${brand.nameFa}`, 'تکنو خان'],
    alternates: { canonical },
    robots,
    openGraph: {
      title: `خرید محصولات ${brand.nameFa} | تکنو خان`,
      description,
      url: canonical,
      images: brand.logo
        ? [{ url: brand.logo, width: 600, height: 360, alt: `لوگوی برند ${brand.nameFa} (${brand.name})` }]
        : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `خرید محصولات ${brand.nameFa}`,
      description,
      images: brand.logo ? [brand.logo] : undefined,
    },
  };
}

/** Dedicated brand page: the full shop engine locked onto one brand + category/peer-brand links + visible FAQ schema. */
export default async function BrandPage({ params, searchParams }: BrandPageProps) {
  const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
  const decoded = safeDecodeURIComponent(slug);
  if (!decoded) notFound();
  const brand = findStoreBrand(decoded);

  if (brand && decoded !== brand.id) {
    permanentRedirect(`/brand/${brand.id}`);
  }

  const parsedQuery = parseShopQuery(rawQuery);
  const isCanonicalUnfiltered = shopQueryToSearchParams(parsedQuery) === '';
  const brandName = brand?.name ?? decoded;
  const canonicalBrandId = brand?.id ?? decoded.toLowerCase();
  const { canonical } = resolveCatalogIndexation(rawQuery, `/brand/${encodeURIComponent(canonicalBrandId)}`);
  const query = { ...parsedQuery, brands: [brandName] };
  const [products, categories, brands, relatedArticles] = await Promise.all([
    getProducts(query),
    getStoreCategories(),
    getStoreBrands(),
    getRelatedArticlesForTopic([brand?.name, brand?.nameFa, decoded], 3),
  ]);

  if (!brand && !products.data.pagination?.total) notFound();

  const displayName = brand?.nameFa ?? brandName;
  const brandDescription = brand
    ? `همه‌ی محصولات اورجینال ${brand.nameFa} (${brand.name}) با ضمانت اصالت کالا و مشخصات فنی شفاف.`
    : `لیست محصولات اورجینال برند ${displayName} در فروشگاه تکنو خان.`;
  const activeCategories = extractActiveCategoriesFromProducts(products.data.items, 8);
  const peerBrands = getPeerBrands(canonicalBrandId, 8);
  const totalCount = products.data.pagination?.total ?? products.data.items.length;
  const faqItems = isCanonicalUnfiltered
    ? buildBrandFaqItems(
        { id: canonicalBrandId, name: brandName, nameFa: displayName, country: brand?.country },
        activeCategories.map((c) => c.category.name),
        totalCount
      )
    : undefined;

  return (
    <>
      <ShopClient
        initialProducts={{ ...products.data, items: products.data.items.map(toCardProduct) }}
        categories={categories.map((c) => ({ id: c.slug, name: c.name }))}
        brands={brands}
        initialQuery={query}
        lockedBrand={{
          id: canonicalBrandId,
          name: `محصولات ${displayName}`,
          nameFa: displayName,
          logo: brand?.logo,
          description: brandDescription,
        }}
      />

      {/* GSC-Targeted Brand SEO Guide & Buying Context */}
      {isCanonicalUnfiltered && (
        <section aria-labelledby="brand-seo-guide" className="container-custom pb-8">
          <article className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <h2 id="brand-seo-guide" className="text-lg font-black text-foreground sm:text-xl">
              {BRAND_SEO_SPOTLIGHTS[canonicalBrandId]?.heading ??
                `راهنمای خرید محصولات ${displayName} (${brandName}) با قیمت روز در تکنو خان`}
            </h2>
            <p className="mt-3 text-sm leading-8 text-muted-foreground">
              {BRAND_SEO_SPOTLIGHTS[canonicalBrandId]?.summary ??
                `در این صفحه می‌توانید لیست کامل محصولات اورجینال برند ${displayName} (${brandName}) را با قیمت روز، مشخصات فنی دقیق و بررسی وضعیت موجودی مشاهده و مقایسه کنید. تمامی کالاهای ${displayName} پیش از ارسال توسط تیم فنی تکنو خان بررسی شده و با تضمین اصالت و ۷ روز مهلت بازگشت به سراسر ایران ارسال می‌شوند.`}
            </p>
            {BRAND_SEO_SPOTLIGHTS[canonicalBrandId]?.highlights && (
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {BRAND_SEO_SPOTLIGHTS[canonicalBrandId]!.highlights.map((item) => (
                  <li
                    key={item}
                    className="rounded-2xl border border-border/70 bg-background p-3.5 text-xs leading-6 text-foreground/85"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      )}

      {/* Multi-Hub Internal Linking: Brand's Active Categories + Peer Brands */}
      <section aria-labelledby="brand-seo-hubs" className="container-custom pb-8">
        <div className="grid gap-5 lg:grid-cols-2">
          {activeCategories.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="brand-seo-hubs" className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Layers className="size-4 text-secondary" aria-hidden="true" />
                  دسته‌بندی‌های محصولات {displayName}
                </h2>
                <Link href="/categories" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  همه دسته‌ها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeCategories.map(({ category, count }) => (
                  <Link
                    key={category.slug}
                    href={`/category/${category.slug}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>{category.name}</span>
                    {count > 1 && (
                      <span className="rounded-md bg-secondary/10 px-1.5 py-0.5 text-[10px] font-bold text-secondary tabular-nums">
                        {toPersianDigits(count)}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {peerBrands.length > 0 && (
            <div className="rounded-3xl border border-border bg-card p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base font-black text-foreground">
                  <Award className="size-4 text-secondary" aria-hidden="true" />
                  سایر برندهای منتخب گجت و لوازم جانبی
                </h2>
                <Link href="/brands" className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline">
                  فهرست همه برندها
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {peerBrands.map((peer) => (
                  <Link
                    key={peer.id}
                    href={`/brand/${peer.id}`}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
                  >
                    <span>{peer.nameFa}</span>
                    <span className="text-[11px] text-muted-foreground" dir="ltr">
                      ({peer.name})
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {relatedArticles.length > 0 && (
        <section aria-labelledby="brand-related-guides" className="container-custom pb-8">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="brand-related-guides" className="text-xl font-black text-foreground">
                راهنماهای خرید مرتبط با محصولات {displayName}
              </h2>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:underline"
              >
                همه مطالب مجله
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {relatedArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/blog/${article.slug}`}
                  className="group rounded-2xl border border-border bg-background p-4 transition-colors hover:border-secondary/60"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {article.category}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold leading-6 text-foreground group-hover:text-secondary">
                    {article.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {article.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {faqItems && faqItems.length > 0 && (
        <section aria-labelledby="brand-faq-heading" className="container-custom pb-12">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <h2 id="brand-faq-heading" className="inline-flex items-center gap-2 text-lg font-black text-foreground">
              <HelpCircle className="size-5 text-secondary" aria-hidden="true" />
              سوالات متداول خرید محصولات {displayName}
            </h2>
            <div className="mt-4 divide-y divide-border">
              {faqItems.map((item) => (
                <details key={item.id} className="group py-3.5 first:pt-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-foreground">
                    <span>{item.question}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="mt-2.5 text-xs leading-7 text-muted-foreground sm:text-sm">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <JsonLd
        data={brandPageJsonLd(
          {
            id: canonicalBrandId,
            name: brandName,
            nameFa: displayName,
            logo: brand?.logo,
            description: brandDescription,
          },
          products.data.items,
          faqItems,
          canonical
        )}
      />
    </>
  );
}
