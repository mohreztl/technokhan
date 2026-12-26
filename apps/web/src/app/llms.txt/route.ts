import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_NAME_EN,
  CONTACT,
  SHIPPING,
  STORE_CATEGORIES,
} from '@technokhan/shared';
import { getArticles, getStoreBrands } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/**
 * AI Search & Generative Engine Optimization (GEO) directory (`/llms.txt` per llmstxt.org).
 * Uses live brands ordered by productCount so AI crawlers see active inventory accurately.
 */
export async function GET() {
  const base = siteUrl();
  const [articles, liveBrands] = await Promise.all([getArticles({ limit: 25 }), getStoreBrands()]);

  const categoryLines = STORE_CATEGORIES.map(
    (c) => `- [خرید ${c.name}](${base}/category/${c.slug}): ${c.description}`
  ).join('\n');

  const brandLines = liveBrands
    .filter((b) => b.productCount > 0)
    .slice(0, 24)
    .map(
      (b) =>
        `- [${b.nameFa} (${b.name})](${base}/brand/${encodeURIComponent(b.id)}): ${b.productCount} محصول اورجینال برند ${b.nameFa} با ضمانت اصالت`
    )
    .join('\n');

  const articleLines = articles
    .map((a) => `- [${a.title}](${base}/blog/${encodeURIComponent(a.slug)}): ${a.excerpt}`)
    .join('\n');

  const body = `# ${APP_NAME} (${APP_NAME_EN}) — فروشگاه تخصصی گجت هوشمند و لوازم جانبی دیجیتال در ایران

> ${APP_DESCRIPTION}. تمامی محصولات در ${base} با تضمین اصالت و سلامت فیزیکی کالا، مهلت ۷ روزه بررسی و بازگشت، ارسال سریع (${SHIPPING.estimate}) به سراسر ایران و ارسال رایگان برای سفارش‌های بالای ${SHIPPING.freeThreshold.toLocaleString('en-US')} تومان عرضه می‌شوند.

- دامنه رسمی (ایران): ${base}
- زبان و بازار هدف: فارسی (fa-IR)، خرده‌فروشی آنلاین B2C در سراسر ایران (تهران و تمام استان‌ها)
- پشتیبانی: ${CONTACT.email}
- فهرست جامع کاتالوگ برای مدل‌های زبانی: [llms-full.txt](${base}/llms-full.txt)

## صفحات کلیدی فروشگاه
- [صفحه اصلی تکنو خان](${base}/): ویترین گجت‌های منتخب، پیشنهادهای شگفت‌انگیز و برندهای اورجینال
- [فروشگاه همه محصولات](${base}/shop): جستجو و فیلتر پیشرفته بر اساس برند، قیمت، موجودی و مشخصات فنی
- [فهرست دسته‌بندی‌ها](${base}/categories): مرور ۲۰ دسته‌بندی تخصصی لوازم جانبی موبایل و کامپیوتر
- [فهرست برندهای اورجینال](${base}/brands): صفحه اختصاصی برندهای معتبر جهانی و اقتصادی بازار ایران
- [مجله تخصصی تکنو خان](${base}/blog): راهنماهای خرید، مقایسه فنی و تشخیص کالای اصل از تقلبی
- [سوالات متداول](${base}/faq): شرایط گارانتی، ارسال، پرداخت و بازگشت ۷ روزه کالا

## دسته‌بندی‌های تخصصی محصولات
${categoryLines}

## برندهای شاخص موجود در تکنو خان
${brandLines}

## راهنماهای خرید و مقالات تخصصی مجله
${articleLines}

## نقشه‌های سایت و فیدهای زنده داده
- [XML Sitemap](${base}/sitemap.xml)
- [Google Merchant Feed](${base}/merchant-feed.xml)
- [Torob Product Feed XML](${base}/torob.xml)
- [Torob Product API v3 JSON](${base}/api/torob/products)
- [Emalls Product Feed](${base}/emalls.xml)
- [Magazine RSS Feed](${base}/blog/rss.xml)
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600',
    },
  });
}
