import type { FaqItem, StoreCategory } from '@technokhan/shared';
import {
  STORE_CATEGORIES,
  categoryForRawName,
  cleanPersianText,
  effectivePrice,
  findStoreBrand,
  normalizeTaxonomyText,
  toPersianDigits,
  type Product,
} from '@technokhan/shared';
import { prisma } from '../../lib/prisma';
import { invalidateArticleCache } from '../../lib/catalog-cache';
import { stripHtmlToText } from './html-blocks';

const DEFAULT_COVER_BY_SLUG: Record<string, string> = {
  'cables-chargers': '/images/blog/gan-guide.webp',
  'phone-cables': '/images/categories/cables.webp',
  headphones: '/images/blog/noise-cancelling.webp',
  airpods: '/images/blog/noise-cancelling.webp',
  powerbank: '/images/blog/powerbank-guide.webp',
  holders: '/images/blog/minimal-desk.webp',
  smartwatch: '/images/categories/wearables.webp',
  'computer-accessories': '/images/blog/minimal-desk.webp',
  gaming: '/images/categories/gaming.webp',
  'flash-memory': '/images/categories/cables.webp',
  'adapters-hubs': '/images/categories/cables.webp',
};

const CATEGORY_TECHNICAL_TIPS: Record<string, string[]> = {
  'cables-chargers': [
    'بررسی توان خروجی واقعی (وات) متناسب با حداکثر توان شارژ سریع گوشی شما (مثلاً ۲۵ یا ۴۵ وات برای سامسونگ و ۲۰ تا ۳۰ وات PD برای آیفون).',
    'توجه به استاندارد Power Delivery (PD) و PPS برای کنترل هوشمند ولتاژ و جلوگیری از داغ‌شدن باتری.',
    'انتخاب شارژرهای مجهز به فناوری GaN در توان‌های بالا برای ابعاد کوچک‌تر و راندمان حرارتی بهتر.',
    'استفاده هم‌زمان از کابل استاندارد با توان عبوری متناسب (مثلاً کابل ۶۰ یا ۱۰۰ وات برای شارژرهای فست).',
  ],
  'phone-cables': [
    'تناسب نوع سوکت (دوسر تایپ‌سی C.C، تایپ‌سی به لایتنینگ C.I یا USB به تایپ‌سی) با آداپتور شارژر و درگاه گوشی.',
    'مقاومت روکش کابل (کنفی، برزنتی یا TPE تقویت‌شده در محل گلوگاه سوکت) در برابر خمش روزمره.',
    'توان عبوری کابل (آمپر و وات) برای فعال‌شدن شارژ فوق‌سریع و انتقال داده بدون قطعی.',
    'انتخاب طول استاندارد (۱ تا ۱.۲ متر برای میز و پاوربانک، ۱.۵ تا ۲ متر برای کنار تخت یا خودرو).',
  ],
  headphones: [
    'تعیین نوع کاربری اصلی: مکالمه روزمره، موسیقی، ورزش یا استفاده طولانی‌مدت پشت میز.',
    'توجه به نوع اتصال (بلوتوث نسخه ۵.۳ به بالا برای تأخیر کم، یا سوکت تایپ‌سی / جک ۳.۵ میلی‌متری بدون نیاز به شارژ).',
    'بررسی ارگونومی سری‌های سیلیکونی یا بالشتک‌ها و وجود میکروفون با قابلیت کاهش نویز مکالمه.',
    'ظرفیت باتری کیس و گوشی‌ها در مدل‌های بی‌سیم برای شارژدهی کامل در طول روز.',
  ],
  airpods: [
    'کیفیت میکروفون در محیط‌های شلوغ و پایداری اتصال بلوتوث دوگانه با گوشی‌های اندروید و آیفون.',
    'وجود قابلیت حذف نویز فعال (ANC) یا حالت شفافیت صدا (Transparency) در مدل‌های پرو.',
    'ظرفیت باتری کیس شارژ، پشتیبانی از درگاه Type-C یا شارژ بی‌سیم مگ‌سیف.',
    'طراحی ارگونومیک سری سیلیکونی یا نیمه‌داخلی متناسب با فرم گوش برای جلوگیری از خستگی.',
  ],
  holders: [
    'محل نصب هولدر: داشبورد و شیشه (مکش قوی)، دریچه کولر (گیره قفل‌شونده) یا رومیزی (پایه سنگین و قابل تنظیم).',
    'نوع نگهداری گوشی: مگنتی/مگ‌سیف برای نصب یک‌دستی سریع یا بازویی مکانیکی برای جاده‌های ناهموار.',
    'قابلیت چرخش ۳۶۰ درجه برای تنظیم زاویه دید عمودی و افقی هنگام مسیریابی.',
    'وجود پد سیلیکونی ضدخش در نقاط تماس با بدنه یا قاب گوشی.',
  ],
  speakers: [
    'توان خروجی واقعی (RMS) و تفکیک فرکانس‌های بم (بیس) و زیر در حجم صدای بالا.',
    'ظرفیت باتری و مدت زمان پخش مداوم با یک بار شارژ کامل.',
    'تنوع ورودی‌ها شامل بلوتوث، فلش مموری USB، کارت حافظه، AUX و قابلیت جفت‌سازی TWS دو اسپیکر.',
    'مقاومت بدنه در برابر پاشش آب و ضربه برای استفاده در سفر و فضای باز.',
  ],
  'phone-cases': [
    'تطابق دقیق برش‌های دوربین، دکمه‌ها و درگاه شارژ با مدل دقیق گوشی شما.',
    'لبه برجسته محافظ اطراف ماژول لنز دوربین و نمایشگر برای جلوگیری از تماس مستقیم با سطح.',
    'وجود حلقه مغناطیسی استاندارد MagSafe برای اتصال مطمئن به شارژر بی‌سیم، پاوربانک و هولدر مگنتی.',
    'جنس متریال ضدزردشدگی و مقاوم در برابر شوک ضربه در چهار گوشه قاب.',
  ],
  'screen-protector': [
    'پوشش کامل لبه به لبه (Full Glue) بدون ایجاد حباب یا کاهش حساسیت تاچ نمایشگر.',
    'سختی استاندارد 9H و لایه اولئوفوبیک برای جذب کمتر اثر انگشت و چربی.',
    'تناسب لبه‌های گلس با انواع قاب گوشی تا پس از نصب قاب، گلس از گوشه‌ها بلند نشود.',
    'شفافیت نوری بالا برای حفظ کیفیت رنگ و روشنایی اصلی صفحه نمایش.',
  ],
  smartwatch: [
    'کیفیت و روشنایی پنل نمایشگر (به‌ویژه خوانایی زیر نور مستقیم آفتاب) و روانی رابط کاربری.',
    'پشتیبانی از مکالمه بلوتوثی مستقیم، نمایش صحیح اعلانات و فونت فارسی بدون به‌هم‌ریختگی.',
    'دقت سنسورهای پایش ضربان قلب، گام‌شمار، حالت‌های ورزشی و مقاومت در برابر تعریق و آب.',
    'استاندارد سایز بند برای تعویض آسان با بندهای سیلیکونی، فلزی یا پارچه‌ای.',
  ],
  powerbank: [
    'انتخاب ظرفیت مناسب: ۱۰٬۰۰۰ میلی‌آمپر برای حمل روزانه سبک، ۲۰٬۰۰۰ و ۳۰٬۰۰۰ میلی‌آمپر برای سفر و چند دستگاه.',
    'پشتیبانی از خروجی و ورودی شارژ سریع PD / QC از طریق درگاه Type-C.',
    'وجود مدارهای محافظتی چندگانه در برابر نوسان جریان، اتصال کوتاه و افزایش دما.',
    'قابلیت شارژ بی‌سیم مغناطیسی (مگ‌سیف) در مدل‌های ترکیبی برای حذف کابل در حرکت.',
  ],
  'flash-memory': [
    'انتخاب ظرفیت بهینه (۱۶ و ۳۲ گیگابایت برای اسناد و موسیقی خودرو، ۶۴ و ۱۲۸ گیگابایت برای ویدیو و بکاپ حجیم).',
    'توجه به نسل رابط USB 3.0 / USB 3.1 برای سرعت خواندن و نوشتن چندبرابری نسبت به USB 2.0.',
    'جنس بدنه (فلزی ضدضربه یا مینیاتوری مخصوص ضبط خودرو و لپ‌تاپ) متناسب با محل اتصال.',
    'اطمینان از اصالت تراشه حافظه برای جلوگیری از پریدن اطلاعات یا افت سرعت ناگهانی.',
  ],
  'car-chargers': [
    'پشتیبانی هم‌زمان از ولتاژ ۱۲ و ۲۴ ولت خودروهای سواری و سنگین با تثبیت‌کننده جریان.',
    'داشتن دو درگاه مجزا (USB-A + USB-C PD) برای شارژ سریع دو گوشی به‌طور هم‌زمان.',
    'ابعاد فشرده و فنرهای کناری مستحکم برای عدم قطع اتصال در دست‌اندازها.',
    'بدنه مقاوم در برابر حرارت کابین خودرو و فیوز داخلی محافظ مدار.',
  ],
  'multi-chargers': [
    'توان کل قابل تحمل چندراهی (معمولاً ۲۵۰۰ تا ۳۰۰۰ وات) و کلید قطع‌کن اصلی محافظ‌دار.',
    'وجود پورت‌های هوشمند USB و Type-C داخلی برای حذف نیاز به آداپتورهای متعدد روی میز.',
    'طول و ضخامت کابل اصلی تغذیه و جنس مغزی برنجی پریزها برای جلوگیری از جرقه و افت ولتاژ.',
    'فاصله استاندارد بین پریزها تا دوشاخه‌ها و آداپتورهای بزرگ مزاحم یکدیگر نشوند.',
  ],
  'adapters-hubs': [
    'پشتیبانی از استاندارد USB 3.0 در مبدل‌های OTG و هاب‌ها برای انتقال سریع فایل از فلش و هارد اکسترنال.',
    'کیفیت تراشه داخلی در مبدل‌های صدا، HDMI و شبکه برای جلوگیری از نویز یا تأخیر تصویر.',
    'بدنه آلومینیومی در هاب‌های چندکاره برای دفع سریع‌تر حرارت هنگام اتصال چند تجهیز هم‌زمان.',
    'سازگاری بدون نیاز به نصب درایور (Plug & Play) با اندروید، iOS، ویندوز و مک.',
  ],
  'computer-accessories': [
    'دقت سنسور اپتیکال (DPI قابل تنظیم) و طراحی ارگونومیک ماوس برای جلوگیری از خستگی مچ دست.',
    'پایداری دانگل بی‌سیم ۲.۴ گیگاهرتز یا بلوتوث و مصرف بهینه باتری در ماوس و کیبوردهای وایرلس.',
    'کیفیت کلیدها، حروف فارسی حک‌شده روی کیبورد و مقاومت کابل در مدل‌های سیمی.',
    'سازگاری کامل با سیستم‌عامل‌های ویندوز و مک بدون نیاز به تنظیمات پیچیده.',
  ],
  batteries: [
    'تفاوت باتری آلکالاین با باتری معمولی (زینک-کربن): مدل‌های آلکالاین برای ماوس، دسته بازی، فشارسنج و اسباب‌بازی چندین برابر عمر بیشتری دارند.',
    'انتخاب سایز دقیق (قلمی AA، نیم‌قلم AAA، کتابی ۹ ولت یا سکه‌ای ریموت) مطابق مشخصات دستگاه.',
    'توجه به تاریخ تولید تازه و ساختار ضدنشت (Anti-Leak) برای محافظت از فنرهای جاباتری دستگاه.',
    'استفاده از باتری‌های شارژی استاندارد برای دستگاه‌های پرمصرف روزانه.',
  ],
};

function formatTomanText(amount: number): string {
  return `${toPersianDigits(Math.round(amount).toLocaleString('en-US'))} تومان`;
}

interface MatchableProduct {
  id: string;
  slug: string | null;
  name: string;
  category: string;
  brand: string | null;
  tags: string[];
  price: number;
  discountPrice: number | null;
  stock: number;
  featured: boolean;
}

/**
 * Finds the best matching active products for an article based on category, brand,
 * and keyword overlap, prioritizing in-stock products.
 */
export function matchProductsForArticleText(
  article: { title: string; excerpt?: string | null; category?: string; tags?: string[]; slug: string },
  products: MatchableProduct[],
  limit = 6
): string[] {
  const haystack = normalizeTaxonomyText(
    `${article.title} ${article.excerpt ?? ''} ${(article.tags ?? []).join(' ')} ${article.slug.replace(/-/g, ' ')}`
  );
  const tokens = haystack
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['خرید', 'بهترین', 'راهنمای', 'مقایسه', 'کدام', 'چیست', 'تکنو', 'خان'].includes(w));

  const scored = products.map((product) => {
    let score = 0;
    const tax = categoryForRawName(product.category);
    const prodText = normalizeTaxonomyText(
      `${product.name} ${product.category} ${tax?.name ?? ''} ${product.brand ?? ''} ${product.tags.join(' ')}`
    );

    if (tax && haystack.includes(normalizeTaxonomyText(tax.name))) score += 12;
    if (tax && article.slug.includes(tax.slug)) score += 20;
    if (product.brand) {
      const brandInfo = findStoreBrand(product.brand);
      if (
        haystack.includes(normalizeTaxonomyText(product.brand)) ||
        (brandInfo && haystack.includes(normalizeTaxonomyText(brandInfo.nameFa)))
      ) {
        score += 14;
      }
    }
    for (const token of tokens) {
      if (prodText.includes(token)) score += 3;
    }
    if (product.stock > 0 && score > 0) score += 10;
    if (product.featured && score > 0) score += 3;

    return { key: product.slug ?? product.id, score, stock: product.stock };
  });

  return scored
    .filter((item) => item.score >= 6)
    .sort((a, b) => b.score - a.score || b.stock - a.stock)
    .slice(0, limit)
    .map((item) => item.key);
}

/**
 * Enriches existing database articles: cleans Arabic typography, computes SEO title/description,
 * assigns fallback cover artwork if missing, and auto-links related products.
 */
export async function syncExistingArticlesSeoAndLinks(): Promise<{
  scanned: number;
  updated: number;
  urls: string[];
}> {
  const [articles, products] = await Promise.all([
    prisma.article.findMany({ where: { isActive: true } }),
    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        brand: true,
        tags: true,
        price: true,
        discountPrice: true,
        stock: true,
        featured: true,
      },
    }),
  ]);

  let updated = 0;
  const urls: string[] = [];

  for (const article of articles) {
    const cleanTitle = cleanPersianText(article.title);
    const plainBody = stripHtmlToText(article.content);
    const cleanExcerpt =
      article.excerpt && cleanPersianText(article.excerpt).length >= 50
        ? cleanPersianText(article.excerpt).slice(0, 165)
        : plainBody.slice(0, 155).trim();

    const seoTitle = article.seoTitle || cleanTitle.slice(0, 68);
    const seoDescription = article.seoDescription || cleanExcerpt.slice(0, 158);

    const matchedProducts =
      article.relatedProductIds.length >= 3
        ? article.relatedProductIds
        : matchProductsForArticleText(
            {
              title: cleanTitle,
              excerpt: cleanExcerpt,
              category: article.category,
              tags: article.tags,
              slug: article.slug,
            },
            products,
            6
          );

    // Pick a clean local cover fallback if coverImage is missing
    let coverImage = article.coverImage;
    if (!coverImage || !coverImage.trim()) {
      const matchedCat = STORE_CATEGORIES.find((cat) =>
        normalizeTaxonomyText(`${cleanTitle} ${article.slug}`).includes(normalizeTaxonomyText(cat.name.split(' ')[0] ?? ''))
      );
      coverImage =
        (matchedCat && (DEFAULT_COVER_BY_SLUG[matchedCat.slug] ?? matchedCat.image)) ||
        '/images/blog/gan-guide.webp';
    }

    const needsUpdate =
      cleanTitle !== article.title ||
      cleanExcerpt !== (article.excerpt ?? '') ||
      seoTitle !== (article.seoTitle ?? '') ||
      seoDescription !== (article.seoDescription ?? '') ||
      coverImage !== article.coverImage ||
      JSON.stringify(matchedProducts) !== JSON.stringify(article.relatedProductIds);

    if (needsUpdate) {
      await prisma.article.update({
        where: { id: article.id },
        data: {
          title: cleanTitle,
          excerpt: cleanExcerpt,
          seoTitle,
          seoDescription,
          coverImage,
          relatedProductIds: matchedProducts,
        },
      });
      updated++;
      urls.push(`/blog/${article.slug}`);
    }
  }

  if (updated > 0) invalidateArticleCache();
  return { scanned: articles.length, updated, urls };
}

function buildBuyingGuideForCategory(
  category: StoreCategory,
  categoryProducts: MatchableProduct[]
): {
  slug: string;
  title: string;
  seoTitle: string;
  excerpt: string;
  seoDescription: string;
  coverImage: string;
  tags: string[];
  relatedProductIds: string[];
  faq: FaqItem[];
  content: string;
  passesQualityGate: boolean;
} {
  const sorted = [...categoryProducts].sort(
    (a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0) || Number(b.featured) - Number(a.featured)
  );
  const priced = sorted.filter((p) => p.price > 0);
  const prices = priced.map((p) => effectivePrice(p as unknown as Product)).sort((a, b) => a - b);
  const minPrice = prices[0] ?? 0;
  const maxPrice = prices[prices.length - 1] ?? 0;

  const brandCounts = new Map<string, number>();
  for (const p of sorted) {
    if (!p.brand) continue;
    const known = findStoreBrand(p.brand);
    const label = known ? `${known.nameFa} (${known.name})` : p.brand;
    brandCounts.set(label, (brandCounts.get(label) ?? 0) + 1);
  }
  const topBrands = [...brandCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  const showcaseProducts = sorted.slice(0, 6);
  const relatedProductIds = showcaseProducts.map((p) => p.slug ?? p.id);

  const tips = CATEGORY_TECHNICAL_TIPS[category.slug] ?? [
    `بررسی دقیق مشخصات فنی ${category.name} و تطابق آن با دستگاه مورد استفاده شما.`,
    'توجه به کیفیت ساخت بدنه، استاندارد اتصالات و برند تولیدکننده معتبر.',
    'مقایسه مدل‌های اقتصادی و حرفه‌ای بر اساس نیاز واقعی روزمره.',
    'خرید از فروشگاه تخصصی با تضمین سلامت فیزیکی و اصالت کالا.',
  ];

  const slug = `buying-guide-${category.slug}`;
  const title = `راهنمای خرید ${category.name}؛ نکات فنی انتخاب و مقایسه مدل‌ها`;
  const rawSeoTitle = `راهنمای خرید ${category.name} | قیمت و مقایسه`;
  const seoTitle =
    rawSeoTitle.length <= 45
      ? rawSeoTitle
      : `راهنمای خرید ${category.name}`.slice(0, 45).trim();
  const excerpt = `راهنمای جامع خرید ${category.name} اورجینال؛ نکات فنی مهم، مقایسه برندها، بازه قیمت روز و معرفی مدل‌های منتخب در تکنو خان.`;
  const seoDescription =
    excerpt.length <= 135 ? excerpt : `${excerpt.slice(0, 132).replace(/\s+\S*$/, '').trim()}…`;
  const coverImage =
    DEFAULT_COVER_BY_SLUG[category.slug] ?? category.image ?? '/images/blog/minimal-desk.webp';

  const priceRangeSentence =
    minPrice > 0 && maxPrice > minPrice
      ? `در حال حاضر بازه قیمتی ${toPersianDigits(categoryProducts.length)} مدل فعال در گروه ${category.name} فروشگاه تکنو خان از حدود ${formatTomanText(minPrice)} آغاز شده و در مدل‌های حرفه‌ای‌تر تا ${formatTomanText(maxPrice)} ادامه دارد.`
      : `در فروشگاه تکنو خان مجموعه‌ای متنوع از ${toPersianDigits(categoryProducts.length)} مدل ${category.name} با مشخصات فنی شفاف گردآوری شده است.`;

  const brandsSentence =
    topBrands.length > 0
      ? `از میان سازندگان موجود در این دسته‌بندی، برندهای ${topBrands.join('، ')} بیشترین تنوع و تقاضا را میان خریداران دارند و امتحان خود را در استفاده روزمره پس داده‌اند.`
      : `مدل‌های عرضه‌شده در این بخش پیش از قرارگیری در ویترین از نظر سلامت ساخت و کارایی واقعی بررسی می‌شوند.`;

  const modelBullets = showcaseProducts
    .map((p) => {
      const pPrice = effectivePrice(p as unknown as Product);
      const stockLabel = p.stock > 0 ? 'موجود و آماده ارسال' : 'قابل بررسی در کاتالوگ';
      const priceLabel = pPrice > 0 ? ` — قیمت حدودی: ${formatTomanText(pPrice)}` : '';
      return `<li>${cleanPersianText(p.name)} (${stockLabel}${priceLabel})</li>`;
    })
    .join('\n');

  const tipsBullets = tips.map((tip) => `<li>${tip}</li>`).join('\n');

  const faq: FaqItem[] = [
    {
      question: `مهم‌ترین نکته فنی هنگام خرید ${category.name} چیست؟`,
      answer: tips[0] ?? category.description,
    },
    {
      question: `قیمت ${category.name} اورجینال در تکنو خان چقدر است؟`,
      answer:
        minPrice > 0 && maxPrice > 0
          ? `بسته به برند، توان فنی و قابلیت‌ها، قیمت مدل‌های ${category.name} بین ${formatTomanText(minPrice)} تا ${formatTomanText(maxPrice)} متغیر است و به‌صورت روزانه بروزرسانی می‌شود.`
          : `قیمت مدل‌های ${category.name} بر اساس برند و مشخصات فنی در صفحه دسته‌بندی به‌روز درج شده است.`,
    },
    {
      question: `کدام برندهای ${category.name} ارزش خرید بالاتری دارند؟`,
      answer:
        topBrands.length > 0
          ? `برندهای ${topBrands.slice(0, 4).join('، ')} به دلیل کیفیت ساخت استاندارد، دوام بالا و تناسب قیمت با کارایی، از بهترین گزینه‌های موجود در بازار ایران محسوب می‌شوند.`
          : `پیشنهاد می‌شود مدل‌هایی را انتخاب کنید که مشخصات فنی شفاف و ضمانت اصالت و سلامت فیزیکی دارند.`,
    },
    {
      question: `چگونه از سازگاری ${category.name} با دستگاه خود مطمئن شویم؟`,
      answer:
        'در صفحه هر محصول در تکنو خان جدول مشخصات فنی شامل نوع رابط، توان، ظرفیت و دستگاه‌های سازگار درج شده است تا پیش از ثبت سفارش، انتخاب دقیق و بدون خطا داشته باشید.',
    },
  ];

  const content = [
    `<p>${category.description} انتخاب درست در دسته ${category.name} نه‌تنها تجربه کاربری روزمره شما را ارتقا می‌دهد، بلکه از هزینه‌های تکراری بابت خرابی زودهنگام یا ناسازگاری با دستگاه جلوگیری می‌کند.</p>`,
    `<h2>چرا انتخاب اصولی ${category.name} اهمیت دارد؟</h2>`,
    `<p>بسیاری از کاربران هنگام خرید لوازم جانبی دیجیتال تنها به ظاهر یا قیمت اولیه توجه می‌کنند؛ در حالی که استاندارد قطعات داخلی، کیفیت سوکت‌ها و هماهنگی مشخصات فنی با گوشی یا لپ‌تاپ، عامل اصلی دوام و ایمنی دستگاه است. ${priceRangeSentence}</p>`,
    `<h2>مهم‌ترین معیارهای فنی پیش از خرید ${category.name}</h2>`,
    `<p>برای اینکه بهترین انتخاب را متناسب با بودجه و دستگاه خود داشته باشید، این چک‌لیست فنی را مدنظر قرار دهید:</p>`,
    `<ul>\n${tipsBullets}\n</ul>`,
    `<aside><strong>نکته تخصصی تکنو خان</strong>پیش از نهایی‌کردن خرید، حتماً بخش «مشخصات فنی» در صفحه محصول را با مدل دقیق گوشی یا دستگاه خود مطابقت دهید و در صورت نیاز از فیلترهای تخصصی صفحه دسته‌بندی استفاده کنید.</aside>`,
    `<h2>بررسی برندهای معتبر و بازه قیمتی در بازار</h2>`,
    `<p>${brandsSentence} هنگام مقایسه قیمت‌ها توجه داشته باشید که اختلاف قیمت میان مدل‌های هم‌رده معمولاً ناشی از کیفیت تراشه داخلی، جنس روکش یا بدنه، توان واقعی خروجی و استانداردهای ایمنی است.</p>`,
    `<h2>مدل‌های منتخب ${category.name} در تکنو خان</h2>`,
    `<p>در ادامه فهرستی از مدل‌های شاخص این دسته‌بندی را مشاهده می‌کنید که بر اساس موجودی، محبوبیت و ارزش خرید در کاتالوگ فروشگاه قرار گرفته‌اند (لینک مستقیم خرید هر مدل در پایان همین مقاله درج شده است):</p>`,
    `<ul>\n${modelBullets}\n</ul>`,
    `<h2>نکات نگهداری برای افزایش طول عمر ${category.name}</h2>`,
    `<p>نگهداری صحیح نقش مهمی در افزایش عمر مفید تجهیزات دیجیتال دارد. از قرار دادن گجت‌ها و کابل‌ها در معرض حرارت مستقیم، رطوبت بالا یا کشیدگی شدید خودداری کنید و هنگام جدا کردن اتصالات، همیشه بدنه سوکت را در دست بگیرید. همچنین تمیز نگه داشتن درگاه‌های اتصال از گردوغبار، کیفیت شارژ و انتقال سیگنال را در بالاترین سطح نگه می‌دارد.</p>`,
    `<h2>سوالات متداول خرید ${category.name}</h2>`,
    ...faq.flatMap((item) => [`<h3>${item.question}</h3>`, `<p>${item.answer}</p>`]),
  ].join('\n\n');

  const wordCount = stripHtmlToText(content).split(/\s+/).filter(Boolean).length;
  const headingCount = (content.match(/<h[23]>/g) ?? []).length;
  const passesQualityGate =
    wordCount >= 320 &&
    headingCount >= 5 &&
    seoDescription.length >= 90 &&
    seoDescription.length <= 165 &&
    relatedProductIds.length >= 2 &&
    faq.length >= 3;

  return {
    slug,
    title,
    seoTitle,
    excerpt,
    seoDescription,
    coverImage,
    tags: [...new Set([category.name, ...category.keywords, 'راهنمای خرید'])].slice(0, 8),
    relatedProductIds,
    faq,
    content,
    passesQualityGate,
  };
}

/**
 * Automatically generates or refreshes data-driven Persian buying guides for store categories
 * that have active products, publishing only guides that pass the SEO quality gate.
 */
export async function generateCategoryBuyingGuides(options: {
  maxNewGuides?: number;
  refreshAutoGenerated?: boolean;
} = {}): Promise<{
  categoriesChecked: number;
  created: number;
  refreshed: number;
  skippedQualityGate: number;
  urls: string[];
}> {
  const maxNew = options.maxNewGuides ?? 20;
  const refreshExisting = options.refreshAutoGenerated ?? true;

  const [products, existingArticles] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        slug: true,
        name: true,
        category: true,
        brand: true,
        tags: true,
        price: true,
        discountPrice: true,
        stock: true,
        featured: true,
      },
    }),
    prisma.article.findMany({
      select: { id: true, slug: true, isAutoGenerated: true },
    }),
  ]);

  const existingBySlug = new Map(existingArticles.map((a) => [a.slug, a]));
  const productsByCatSlug = new Map<string, MatchableProduct[]>();
  for (const product of products) {
    const tax = categoryForRawName(product.category);
    if (!tax) continue;
    const list = productsByCatSlug.get(tax.slug);
    if (list) list.push(product);
    else productsByCatSlug.set(tax.slug, [product]);
  }

  let created = 0;
  let refreshed = 0;
  let skippedQualityGate = 0;
  const urls: string[] = [];

  for (const category of STORE_CATEGORIES) {
    const catProducts = productsByCatSlug.get(category.slug) ?? [];
    if (catProducts.length < 3) continue;

    const slug = `buying-guide-${category.slug}`;
    const existing = existingBySlug.get(slug);
    if (existing && (!existing.isAutoGenerated || !refreshExisting)) continue;
    if (!existing && created >= maxNew) continue;

    const guide = buildBuyingGuideForCategory(category, catProducts);
    if (!guide.passesQualityGate) {
      skippedQualityGate++;
      continue;
    }

    if (!existing) {
      await prisma.article.create({
        data: {
          slug: guide.slug,
          title: guide.title,
          excerpt: guide.excerpt,
          content: guide.content,
          category: 'راهنمای خرید',
          coverImage: guide.coverImage,
          tags: guide.tags,
          author: 'تحریریه فنی تکنو خان',
          seoTitle: guide.seoTitle,
          seoDescription: guide.seoDescription,
          relatedProductIds: guide.relatedProductIds,
          faq: guide.faq as unknown as object,
          isAutoGenerated: true,
          isActive: true,
        },
      });
      created++;
      urls.push(`/blog/${guide.slug}`);
    } else {
      await prisma.article.update({
        where: { id: existing.id },
        data: {
          title: guide.title,
          excerpt: guide.excerpt,
          content: guide.content,
          coverImage: guide.coverImage,
          tags: guide.tags,
          seoTitle: guide.seoTitle,
          seoDescription: guide.seoDescription,
          relatedProductIds: guide.relatedProductIds,
          faq: guide.faq as unknown as object,
          isActive: true,
        },
      });
      refreshed++;
      urls.push(`/blog/${guide.slug}`);
    }
  }

  if (created > 0 || refreshed > 0) invalidateArticleCache();

  return {
    categoriesChecked: STORE_CATEGORIES.length,
    created,
    refreshed,
    skippedQualityGate,
    urls,
  };
}
