// Idempotent Mizfa SEO Cleanup + SERP Brief Content Publisher
// Usage: node dist/jobs/mizfa-seo-cleanup.js
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { invalidateArticleCache, invalidateCatalogCache } from '../lib/catalog-cache';
import { revalidateStorefront, submitUrlsToIndexNow } from '../services/seo/indexing';

const LEGACY_WP_ARTICLE_REDIRECTS: Array<{ slug: string; targetPath: string }> = [
  { slug: 'home', targetPath: '/' },
  { slug: 'shop', targetPath: '/shop' },
  { slug: 'cart', targetPath: '/cart' },
  { slug: 'checkout', targetPath: '/checkout' },
  { slug: 'my-account', targetPath: '/profile' },
  { slug: 'contact-us', targetPath: '/contact' },
  { slug: 'about-us', targetPath: '/about' },
  { slug: 'wishlist', targetPath: '/wishlist' },
  { slug: 'blog', targetPath: '/blog' },
  { slug: 'compare-products', targetPath: '/compare' },
  { slug: 'sample-page', targetPath: '/blog' },
  { slug: 'privacy-policy', targetPath: '/privacy' },
  { slug: 'refund_returns', targetPath: '/terms' },
  { slug: 'e1', targetPath: '/category/phone-cases' },
  { slug: 'e3', targetPath: '/category/headphones' },
];

const PRODUCT_SLUG_FIXES: Array<{
  oldSlug: string;
  decodedLegacySlug?: string;
  newSlug: string;
}> = [
  {
    oldSlug: '%d8%b3%d8%a7%d8%b9%d8%aa-%d9%87%d9%88%d8%b4%d9%85%d9%86%d8%af-proone-%d9%85%d8%af%d9%84-pws08',
    decodedLegacySlug: 'ساعت-هوشمند-proone-مدل-pws08',
    newSlug: 'proone-pws08-smartwatch',
  },
  {
    oldSlug: '%d8%b3%d8%a7%d8%b9%d8%aa-%d9%87%d9%88%d8%b4%d9%85%d9%86%d8%af-proone-%d9%85%d8%af%d9%84-pws12',
    decodedLegacySlug: 'ساعت-هوشمند-proone-مدل-pws12',
    newSlug: 'proone-pws12-smartwatch',
  },
  {
    oldSlug: '%d8%a7%d8%b3%d9%be%db%8c%da%a9%d8%b1-sound-bar-%d8%a8%d8%b1%d9%86%d8%af-kimiso-%d9%85%d8%af%d9%84-kms-140',
    decodedLegacySlug: 'اسپیکر-sound-bar-برند-kimiso-مدل-kms-140',
    newSlug: 'kimiso-kms-140-soundbar-speaker',
  },
  {
    oldSlug: 'soreme-ultra-u_c2p-100w-usb-c-cable-1-2m',
    newSlug: 'soreme-ultra-u-c2p-100w-usb-c-cable-1-2m',
  },
  {
    oldSlug: 'ultrasor-type-c-double-ended-tpe-cable-model-u_c11p',
    newSlug: 'ultrasor-type-c-double-ended-tpe-cable-model-u-c11p',
  },
  {
    oldSlug: 'ldnio-wireless-charger-holder-model-mw21_1-2',
    newSlug: 'ldnio-wireless-charger-holder-model-mw21-1-2',
  },
  {
    oldSlug: 'hemp-cable-27w-1-2m-type-c-to-iphone-c-i-ultra-sur-ultra-sur-model-u_c2l',
    newSlug: 'hemp-cable-27w-1-2m-type-c-to-iphone-ultra-sur-u-c2l',
  },
];

function clampWord(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').replace(/\s*\|\s*تکنو\s*خان\s*$/u, '').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const idx = sliced.lastIndexOf(' ');
  const base = idx > maxLen * 0.6 ? sliced.slice(0, idx) : sliced;
  return base.replace(/[،؛.,|\-–—\s]+$/u, '').trim();
}

async function upsertRedirect(sourcePath: string, targetPath: string, reason: string) {
  await prisma.seoRedirect.upsert({
    where: { sourcePath },
    update: { targetPath, statusCode: 301, reason, isActive: true },
    create: { sourcePath, targetPath, statusCode: 301, reason, isActive: true },
  });
}

async function main() {
  let deactivatedArticles = 0;
  let fixedProductSlugs = 0;
  let redirectsUpserted = 0;
  let tightenedArticles = 0;

  // 1. Deactivate leftover WordPress junk articles & register 301 redirects
  for (const item of LEGACY_WP_ARTICLE_REDIRECTS) {
    const res = await prisma.article.updateMany({
      where: { slug: item.slug, isActive: true },
      data: { isActive: false },
    });
    deactivatedArticles += res.count;
    await upsertRedirect(`/blog/${item.slug}`, item.targetPath, 'legacy_wp_article_cleanup');
    redirectsUpserted++;
  }

  // 2. Fix percent-encoded & underscore product slugs + register 301 redirects
  for (const fix of PRODUCT_SLUG_FIXES) {
    const target = await prisma.product.findFirst({ where: { slug: fix.oldSlug } });
    if (target) {
      const collision = await prisma.product.findFirst({ where: { slug: fix.newSlug } });
      if (!collision) {
        await prisma.product.update({
          where: { id: target.id },
          data: { slug: fix.newSlug },
        });
        fixedProductSlugs++;
      }
    }
    await upsertRedirect(`/product/${fix.oldSlug}`, `/product/${fix.newSlug}`, 'slug_normalization');
    redirectsUpserted++;
    if (fix.decodedLegacySlug) {
      await upsertRedirect(`/product/${fix.decodedLegacySlug}`, `/product/${fix.newSlug}`, 'slug_normalization');
      redirectsUpserted++;
    }
  }

  // 3. Upsert 2 high-converting SERP-Brief & Keyword-Gap articles linked to real in-stock products
  const [audioProducts, cableProducts] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        stock: { gt: 0 },
        OR: [
          { category: { contains: 'هدفون' } },
          { category: { contains: 'هندزفری' } },
          { category: { contains: 'ایرپاد' } },
        ],
      },
      orderBy: [{ featured: 'desc' }, { stock: 'desc' }],
      take: 6,
      select: { slug: true, id: true },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        stock: { gt: 0 },
        OR: [{ category: { contains: 'کابل' } }, { name: { contains: 'تایپ' } }],
      },
      orderBy: [{ featured: 'desc' }, { stock: 'desc' }],
      take: 6,
      select: { slug: true, id: true },
    }),
  ]);

  const newArticles = [
    {
      slug: 'bluetooth-handsfree-buying-guide',
      title: 'راهنمای خرید هندزفری بلوتوثی و ایرپاد؛ مقایسه ANC، ENC و انتخاب بهترین مدل',
      seoTitle: 'راهنمای خرید هندزفری بلوتوثی و ایرپاد',
      excerpt:
        'راهنمای کامل خرید هندزفری بلوتوثی و ایرپاد اورجینال؛ بررسی انواع TWS و گردنی، تفاوت ANC و ENC، نسخه بلوتوث، باتری و بهترین برندهای بازار ایران.',
      seoDescription:
        'راهنمای جامع خرید هندزفری بلوتوثی و ایرپاد؛ تفاوت ANC و ENC، انتخاب بین TWS و گردنی، بررسی باتری و بهترین مدل‌های موجود در تکنو خان.',
      category: 'راهنمای خرید',
      coverImage: '/images/blog/bluetooth-handsfree-guide.jpg',
      tags: ['خرید هندزفری بلوتوثی', 'راهنمای خرید هندزفری', 'ایرپاد', 'ANC و ENC', 'هدفون بی سیم'],
      author: 'تحریریه فنی تکنو خان',
      relatedProductIds: audioProducts.map((p) => p.slug ?? p.id),
      faq: [
        {
          id: 'faq-bh-anc',
          question: 'تفاوت فناوری ANC و ENC در هندزفری بلوتوثی چیست؟',
          answer:
            'فناوری ANC صدای مزاحم محیط مانند شلوغی مترو یا موتور خودرو را برای گوش شما حذف می‌کند تا موسیقی را شفاف‌تر بشنوید؛ در حالی که ENC صدای محیط و باد را از میکروفون جدا می‌کند تا مخاطب پشت خط صدای شما را واضح دریافت کند.',
        },
        {
          id: 'faq-bh-tws-neck',
          question: 'هندزفری TWS (ایرپاد) بهتر است یا هندزفری دورگردنی؟',
          answer:
            'اگر ظاهر جمع‌وجور، کیس شارژ جیبی و استفاده روزانه اداری برایتان اولویت دارد، مدل‌های TWS انتخاب بهتری هستند؛ اما برای ورزش، دویدن، رانندگی طولانی و شارژدهی مداوم بالای ۱۵ ساعت، هندزفری دورگردنی کاربردی‌تر است.',
        },
        {
          id: 'faq-bh-bt',
          question: 'کدام نسخه بلوتوث برای اتصال پایدار و گیمینگ مناسب است؟',
          answer:
            'مدل‌های مجهز به بلوتوث نسخه ۵.۳ و ۵.۴ علاوه بر مصرف باتری کمتر و اتصال فوری پس از باز کردن درب کیس، دارای حالت Game Mode با تأخیر پایین (کمتر از ۶۵ میلی‌ثانیه) برای بازی و تماشای ویدیو هستند.',
        },
        {
          id: 'faq-bh-battery',
          question: 'شارژدهی استاندارد یک هندزفری بلوتوثی خوب چقدر است؟',
          answer:
            'در مدل‌های TWS استاندارد، هر بار شارژ گوشی‌ها بین ۴ تا ۷ ساعت پخش موسیقی یا مکالمه ارائه می‌دهد و همراه با کیس شارژ مجموعاً ۲۰ تا ۳۵ ساعت شما را از پریز برق بی‌نیاز می‌کند.',
        },
      ],
      content: [
        `<p>خرید هندزفری بلوتوثی و ایرپاد مناسب، در نگاه اول ساده به نظر می‌رسد اما تفاوت در کیفیت میکروفون مکالمه، نوع سری گوشی، فناوری حذف نویز و پایداری اتصال بلوتوث می‌تواند تجربه روزمره شما را کاملاً دگرگون کند. در این راهنمای جامع تکنو خان، تمامی معیارهای فنی لازم را به زبان ساده بررسی می‌کنیم تا با هر بودجه‌ای بهترین انتخاب را داشته باشید.</p>`,
        `<h2>انواع هندزفری بلوتوثی؛ کدام سبک برای کاربری شما مناسب‌تر است؟</h2>`,
        `<p>پیش از بررسی برند و قیمت هندزفری بلوتوثی، باید سبک طراحی متناسب با استفاده روزانه خود را انتخاب کنید:</p>`,
        `<ul>
<li><strong>هندزفری تمام بی‌سیم (TWS / ایرپاد):</strong> بدون هیچ سیمی، همراه با کیس شارژ جمع‌وجور؛ بهترین انتخاب برای استفاده شهری، مترو، مکالمه روزانه و کار اداری. مدل‌های سیلیکونی (In-Ear) ایزولیشن و بیس قوی‌تر و مدل‌های نیمه‌داخلی (Semi-In-Ear) راحتی بیشتری در استفاده چندساعته دارند.</li>
<li><strong>هندزفری دورگردنی (Neckband):</strong> با یک قوس سبک روی گردن قرار می‌گیرد، باتری بزرگ‌تر با شارژدهی طولانی‌تر دارد و هنگام ورزش، دوچرخه‌سواری یا رانندگی هرگز نگران گم شدن گوشی‌ها نخواهید بود.</li>
<li><strong>هدفون روگوشی بلوتوثی (Over-Ear):</strong> مجهز به درایورهای بزرگ ۴۰ میلی‌متری، تفکیک صدای دقیق‌تر و شارژدهی ۳۰ تا ۶۰ ساعته؛ ایده‌آل برای موسیقی حرفه‌ای، کلاس آنلاین، فیلم و گیمینگ.</li>
<li><strong>هندزفری تک‌گوش مکالمه:</strong> طراحی‌شده مخصوص رانندگان و مدیرانی که ساعت‌های طولانی تماس تلفنی دارند و نیاز به شنیدن هم‌زمان صدای محیط دارند.</li>
</ul>`,
        `<h2>تفاوت ANC و ENC؛ کدام فناوری برای شما حیاتی است؟</h2>`,
        `<p>دو اصطلاح بسیار پرکاربرد در مشخصات هندزفری‌های جدید، ANC و ENC هستند که بسیاری از خریداران آن‌ها را با یکدیگر اشتباه می‌گیرند:</p>`,
        `<ul>
<li><strong>حذف نویز فعال (ANC - Active Noise Cancellation):</strong> با استفاده از میکروفون‌های بیرونی، امواج صوتی یکنواخت محیط مثل صدای هواپیما، مترو یا کولر را خنثی می‌کند تا شما در سکوت به موسیقی یا پادکست گوش دهید.</li>
<li><strong>حذف نویز محیطی میکروفون (ENC - Environmental Noise Cancellation):</strong> روی کیفیت صدای خروجی شما هنگام تماس تمرکز دارد و صدای خیابان و باد را حذف می‌کند تا طرف مقابل صدای شما را شفاف بشنود.</li>
</ul>`,
        `<aside><strong>نکته تخصصی تکنو خان</strong>اگر اولویت اصلی شما مکالمه تلفنی در خیابان و خودرو است، وجود ENC چندمیکروفونه از ANC مهم‌تر است؛ اما اگر در محیط‌های پرسر‌وصدا موسیقی گوش می‌دهید یا تمرکز حین کار می‌خواهید، حتماً به سراغ مدل‌های دارای ANC و حالت شفافیت (Transparency Mode) بروید.</aside>`,
        `<h2>معیارهای فنی کلیدی هنگام خرید هندزفری بلوتوثی</h2>`,
        `<ul>
<li><strong>نسخه بلوتوث ۵.۳ یا ۵.۴:</strong> پایداری بیشتر تا برد ۱۰ متر، اتصال سریع‌تر و مصرف انرژی بهینه‌تر نسبت به نسخه‌های قدیمی‌تر.</li>
<li><strong>اندازه درایور و تفکیک صدا:</strong> درایورهای ۱۰ تا ۱۳ میلی‌متری در ایرپادها بیس گرم‌تر و وضوح صدای خواننده بهتری ارائه می‌دهند.</li>
<li><strong>حالت تأخیر پایین (Low Latency / Game Mode):</strong> برای هماهنگی دقیق تصویر و صدا در بازی‌های موبایلی مثل کالاف دیوتی و پابجی حیاتی است.</li>
<li><strong>استاندارد مقاومت در برابر تعریق و پاشش آب (IPX4 / IPX5):</strong> برای استفاده در باشگاه، پیاده‌روی و روزهای بارانی آرامش خیال ایجاد می‌کند.</li>
<li><strong>پورت شارژ Type-C و نمایشگر درصد شارژ کیس:</strong> شارژ سریع‌تر با همان کابل گوشی و آگاهی دقیق از میزان شارژ باقی‌مانده کیس.</li>
</ul>`,
        `<h2>مقایسه برندهای محبوب هندزفری بلوتوثی در بازار ایران</h2>`,
        `<p>در بازه اقتصادی و میان‌رده، برندهای <strong>سلبریت (Celebrat)</strong>، <strong>هیسکا (Hiska)</strong>، <strong>اولتراسور (UltraSur)</strong>، <strong>پرووان (ProOne)</strong> و <strong>الدینیو (LDNIO)</strong> به دلیل تنوع بالا، کیفیت مکالمه قابل‌قبول و قیمت منطقی بسیار پرطرفدار هستند. در رده میان‌رده رو به بالا نیز برندهایی مانند <strong>انکر (Soundcore)</strong>، <strong>شیائومی (Redmi Buds)</strong>، <strong>سامسونگ (Galaxy Buds)</strong> و <strong>اپل (AirPods)</strong> بهترین هماهنگی اکوسیستمی و کیفیت صدای استودیویی را ارائه می‌دهند.</p>`,
        `<h2>نکات نگهداری برای دو برابر کردن عمر باتری ایرپاد</h2>`,
        `<p>برای جلوگیری از افت زودرس باتری کیس شارژ، از آداپتورهای استاندارد ۵ ولت استفاده کنید و کیس را طولانی‌مدت در داشبورد گرم خودرو رها نکنید. همچنین تمیز کردن منظم توری اسپیکر و پین‌های شارژ داخل کیس با گوش‌پاک‌کن خشک، از افت حجم صدا و مشکل شارژ نشدن یکی از گوشی‌ها جلوگیری می‌کند.</p>`,
      ].join('\n\n'),
    },
    {
      slug: 'type-c-fast-cable-buying-guide',
      title: 'راهنمای خرید کابل شارژ تایپ سی فست شارژ؛ تفاوت ۶۰ تا ۲۴۰ وات و تشخیص کابل اصل',
      seoTitle: 'راهنمای خرید کابل شارژ تایپ سی فست شارژ',
      excerpt:
        'همه چیز درباره خرید کابل شارژ تایپ سی (USB-C)؛ تفاوت کابل USB به Type-C با دوسر تایپ‌سی، نقش تراشه E-Marker در توان ۱۰۰ وات و روش تشخیص کابل اصل.',
      seoDescription:
        'راهنمای خرید کابل شارژ تایپ سی فست شارژ؛ تفاوت کابل C به C، توان ۶۰ و ۱۰۰ وات، روکش کنفی یا سیلیکونی و نکات تشخیص کابل اصل در تکنو خان.',
      category: 'راهنمای خرید',
      coverImage: '/images/blog/type-c-cable-guide.jpg',
      tags: ['خرید کابل شارژ تایپ سی', 'کابل دو سر تایپ سی', 'فست شارژ ۱۰۰ وات', 'کابل USB-C', 'راهنمای خرید'],
      author: 'تحریریه فنی تکنو خان',
      relatedProductIds: cableProducts.map((p) => p.slug ?? p.id),
      faq: [
        {
          id: 'faq-tc-cc',
          question: 'تفاوت کابل USB-A به تایپ‌سی با کابل دو سر تایپ‌سی (C به C) چیست؟',
          answer:
            'کابل دو سر تایپ‌سی از پروتکل Power Delivery (PD) و PPS پشتیبانی می‌کند و برای آداپتورهای مدرن ۲۵ و ۴۵ وات سامسونگ، آیفون ۱۵ و ۱۶ و لپ‌تاپ‌ها ضروری است؛ در حالی که کابل USB-A به تایپ‌سی برای شارژرهای قدیمی‌تر، پاوربانک‌های معمولی و پورت خودرو کاربرد دارد.',
        },
        {
          id: 'faq-tc-60-100',
          question: 'برای گوشی موبایل کابل ۶۰ وات کافی است یا ۱۰۰ وات بخریم؟',
          answer:
            'برای گوشی‌های تا توان ۴۵ وات (مثل آیفون ۱۵/۱۶ و اکثر گوشی‌های سامسونگ)، کابل استاندارد ۶۰ وات (3A) کاملاً کافی است؛ اما برای شارژ فوق‌سریع ۴۵ وات به بالا، شیائومی ۶۷ وات یا شارژ لپ‌تاپ، کابل ۱۰۰ وات (5A) مجهز به تراشه E-Marker انتخاب ایمن‌تر و سریع‌تری است.',
        },
        {
          id: 'faq-tc-length',
          question: 'آیا طول ۲ متری کابل باعث کند شدن سرعت شارژ می‌شود؟',
          answer:
            'در کابل‌های بی‌کیفیت با مغزی مس نازک بله؛ اما در کابل‌های استاندارد برندهای معتبر مانند مک‌دودو، الدینیو، اولتراسور و گرند به دلیل استفاده از سیم ضخیم‌تر (AWG پایین‌تر)، افت ولتاژ در طول ۱.۵ تا ۲ متر ناچیز است.',
        },
        {
          id: 'faq-tc-braided',
          question: 'کابل روکش کنفی بهتر است یا سیلیکونی و TPE؟',
          answer:
            'روکش کنفی (بافته‌شده) بیشترین مقاومت را در برابر کشیدگی، گره‌خوردن و پارگی در کیف دارد؛ در حالی که روکش سیلیکونی بسیار نرم و منعطف است و برای استفاده روی میز کار یا کنار تخت حس خوشایندتری می‌دهد.',
        },
      ],
      content: [
        `<p>کابل شارژ تایپ‌سی (USB-C) امروزه به استاندارد مشترک گوشی‌های سامسونگ، شیائومی، آیفون ۱۵ و ۱۶، تبلت‌ها، پاوربانک‌ها و حتی لپ‌تاپ‌ها تبدیل شده است. اما ظاهر یکسان سوکت تایپ‌سی به معنای عملکرد یکسان نیست؛ بسیاری از کابل‌های ارزان‌قیمت توان عبور جریان فست‌شارژ را ندارند و باعث کندی شارژ، داغ شدن سوکت و آسیب تدریجی به باتری می‌شوند.</p>`,
        `<h2>تفاوت کابل USB-A به Type-C با کابل دو سر تایپ‌سی (Type-C to Type-C)</h2>`,
        `<p>اولین قدم پیش از خرید کابل شارژ تایپ‌سی، بررسی نوع خروجی آداپتور دیواری یا پاوربانک شماست:</p>`,
        `<ul>
<li><strong>کابل دو سر تایپ‌سی (Type-C to C):</strong> لازمه استفاده از فناوری USB Power Delivery (PD 3.0) و PPS است. اگر از آداپتور ۲۵ وات یا ۴۵ وات سامسونگ، شارژر ۲۰ تا ۳۵ وات اپل یا آداپتورهای GaN استفاده می‌کنید، حتماً به کابل C به C نیاز دارید.</li>
<li><strong>کابل USB-A به Type-C:</strong> سازگار با شارژرهای دیواری کلاسیک، پورت USB خودرو و پاوربانک‌های دارای خروجی USB-A؛ مناسب فناوری Quick Charge 3.0 و شارژ سریع تا ۱۸ تا ۶۶ وات (در مدل‌های ۶ آمپر).</li>
</ul>`,
        `<h2>توان ۶۰ وات، ۱۰۰ وات یا ۲۴۰ وات؛ نقش تراشه هوشمند E-Marker</h2>`,
        `<p>کابل‌های دو سر تایپ‌سی استاندارد بر اساس حداکثر شدت جریان و توان عبوری به سه رده اصلی تقسیم می‌شوند:</p>`,
        `<ul>
<li><strong>کابل ۶۰ وات (20V / 3A):</strong> استاندارد طلایی برای ۹۰ درصد گوشی‌های هوشمند، تبلت‌ها، هندزفری‌ها و پاوربانک‌ها؛ سبک، منعطف و اقتصادی.</li>
<li><strong>کابل ۱۰۰ وات (20V / 5A) با تراشه E-Marker:</strong> دارای چیپ هوشمند داخل کانکتور که توان مجاز را به شارژر و دستگاه اعلام می‌کند؛ ضروری برای شارژ فوق‌سریع ۴۵ وات سامسونگ (Super Fast Charging 2.0)، گوشی‌های ۶۷ وات و شارژ ایمن مک‌بوک و لپ‌تاپ.</li>
<li><strong>کابل ۲۴۰ وات (PD 3.1 EPR):</strong> نسل جدید کابل‌های فوق‌پرقدرت برای لپ‌تاپ‌های حرفه‌ای و آینده‌نگری کامل در خرید لوازم جانبی.</li>
</ul>`,
        `<aside><strong>نکته تخصصی تکنو خان</strong>اگر گوشی سامسونگ شما از Super Fast Charging 2.0 (۴۵ وات) پشتیبانی می‌کند، برای رسیدن به حداکثر سرعت واقعی حتماً از کابل ۵ آمپر / ۱۰۰ وات تایپ‌سی در کنار آداپتور ۴۵ وات PPS استفاده کنید.</aside>`,
        `<h2>انتخاب جنس روکش و طراحی گلوگاه (SR) برای عمر طولانی</h2>`,
        `<p>بیش از ۸۰ درصد خرابی کابل‌های شارژ در نقطه اتصال سیم به سوکت (گلوگاه کابل) اتفاق می‌افتد. هنگام خرید به وجود محافظ لاستیکی منعطف (Strain Relief)، بدنه آلومینیومی کانکتور و نوع روکش توجه کنید:</p>`,
        `<ul>
<li><strong>روکش کنفی (Nylon Braided):</strong> مقاوم‌ترین گزینه در برابر کشیدگی، ساییدگی داخل کیف و گره‌خوردن.</li>
<li><strong>روکش سیلیکون مایع (Liquid Silicone):</strong> فوق‌العاده نرم، بدون گره‌خوردگی و مقاوم در برابر لک و تغییر رنگ.</li>
<li><strong>روکش TPE تقویت‌شده:</strong> سبک و مشابه کابل‌های فابریک اپل و سامسونگ با قیمت اقتصادی‌تر.</li>
</ul>`,
        `<h2>چگونه کابل تایپ‌سی اصلی و باکیفیت را از مدل فیک تشخیص دهیم؟</h2>`,
        `<p>کانکتور یک کابل تایپ‌سی استاندارد به‌صورت یک‌تکه (بدون درز طولی) ساخته شده، با صدای کلیک ملایم و بدون لقی داخل پورت گوشی قفل می‌شود و حین شارژ سریع داغ نمی‌کند. همچنین وجود گواهی ایمنی برندهای تخصصی مثل <strong>مک‌دودو (Mcdodo)</strong>، <strong>الدینیو (LDNIO)</strong>، <strong>اولتراسور (UltraSur)</strong>، <strong>ارلدام (Earldom)</strong>، <strong>گرند</strong> و کابل‌های اصلی سامسونگ، تضمین‌کننده سلامت باتری و پورت شارژ گوشی شماست.</p>`,
      ].join('\n\n'),
    },
  ];

  let upsertedNewArticles = 0;
  for (const art of newArticles) {
    await prisma.article.upsert({
      where: { slug: art.slug },
      update: {
        title: art.title,
        seoTitle: art.seoTitle,
        excerpt: art.excerpt,
        seoDescription: art.seoDescription,
        category: art.category,
        coverImage: art.coverImage,
        tags: art.tags,
        author: art.author,
        relatedProductIds: art.relatedProductIds,
        faq: art.faq as unknown as object,
        content: art.content,
        isActive: true,
        isAutoGenerated: false,
      },
      create: {
        slug: art.slug,
        title: art.title,
        seoTitle: art.seoTitle,
        excerpt: art.excerpt,
        seoDescription: art.seoDescription,
        category: art.category,
        coverImage: art.coverImage,
        tags: art.tags,
        author: art.author,
        relatedProductIds: art.relatedProductIds,
        faq: art.faq as unknown as object,
        content: art.content,
        isActive: true,
        isAutoGenerated: false,
      },
    });
    upsertedNewArticles++;
  }

  // 4. Tighten seoTitle (<=45 chars) & seoDescription (<=135 chars) on all active articles
  const activeArticles = await prisma.article.findMany({
    where: { isActive: true },
    select: { id: true, slug: true, title: true, excerpt: true, seoTitle: true, seoDescription: true },
  });
  for (const a of activeArticles) {
    const nextTitle = clampWord(a.seoTitle || a.title, 45);
    const rawDesc = (a.seoDescription || a.excerpt || a.title).replace(/\s+/g, ' ').trim();
    const nextDesc = rawDesc.length <= 135 ? rawDesc : `${clampWord(rawDesc, 132)}…`;
    if (nextTitle !== (a.seoTitle ?? '') || nextDesc !== (a.seoDescription ?? '')) {
      await prisma.article.update({
        where: { id: a.id },
        data: { seoTitle: nextTitle, seoDescription: nextDesc },
      });
      tightenedArticles++;
    }
  }

  invalidateArticleCache();
  invalidateCatalogCache();
  await revalidateStorefront({
    tags: ['products', 'articles', 'categories', 'brands'],
    paths: [
      '/',
      '/shop',
      '/blog',
      '/sitemap.xml',
      '/blog/bluetooth-handsfree-buying-guide',
      '/blog/type-c-fast-cable-buying-guide',
    ],
  });

  const indexNow = await submitUrlsToIndexNow([
    '/',
    '/shop',
    '/category/cables-chargers',
    '/category/phone-cables',
    '/category/headphones',
    '/category/airpods',
    '/category/powerbank',
    '/blog/bluetooth-handsfree-buying-guide',
    '/blog/type-c-fast-cable-buying-guide',
    ...PRODUCT_SLUG_FIXES.map((f) => `/product/${f.newSlug}`),
  ]);

  const summary = {
    deactivatedArticles,
    fixedProductSlugs,
    redirectsUpserted,
    upsertedNewArticles,
    tightenedArticles,
    indexNow,
  };
  logger.info(summary, 'Mizfa SEO cleanup & content publish completed');
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    logger.error({ err }, 'Mizfa SEO cleanup failed');
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
