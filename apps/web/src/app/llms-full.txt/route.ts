import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_NAME_EN,
  STORE_BRANDS,
  STORE_CATEGORIES,
  categoryForRawName,
  effectivePrice,
} from '@technokhan/shared';
import { getAllProducts, getArticles } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/**
 * Extended AI Search / GEO catalog index (`/llms-full.txt`) containing live in-stock
 * product summaries, pricing (Toman), SKU/brand specs, categories, and editorial guides.
 */
export async function GET() {
  const base = siteUrl();
  const [{ data: products }, articles] = await Promise.all([
    getAllProducts(),
    getArticles({ limit: 100 }),
  ]);

  const activeInStock = products
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
    .slice(0, 250);

  const productLines = activeInStock
    .map((p) => {
      const price = Math.round(effectivePrice(p));
      const cat = categoryForRawName(p.category)?.name ?? p.category;
      const status = p.stock > 0 ? 'موجود' : 'ناموجود';
      const brand = p.brand ? ` | برند: ${p.brand}` : '';
      return `- [${p.name}](${base}/product/${encodeURIComponent(p.slug ?? p.id)}): دسته ${cat}${brand} | قیمت: ${price.toLocaleString('en-US')} تومان | وضعیت: ${status}`;
    })
    .join('\n');

  const body = `# ${APP_NAME} (${APP_NAME_EN}) — فهرست کامل کاتالوگ و راهنماهای خرید

> ${APP_DESCRIPTION} (${base})

## ۱. دسته‌بندی‌ها (${STORE_CATEGORIES.length} گروه کالایی)
${STORE_CATEGORIES.map((c) => `- [${c.name}](${base}/category/${c.slug}): ${c.description}`).join('\n')}

## ۲. برندها (${STORE_BRANDS.length} برند)
${STORE_BRANDS.map((b) => `- [${b.nameFa} (${b.name})](${base}/brand/${b.id}) — کشور مبدأ: ${b.country}`).join('\n')}

## ۳. مقالات و راهنماهای خرید (${articles.length} مقاله)
${articles.map((a) => `- [${a.title}](${base}/blog/${encodeURIComponent(a.slug)}): ${a.seoDescription ?? a.excerpt}`).join('\n')}

## ۴. نمونه محصولات فعال کاتالوگ (${activeInStock.length} کالا از ${products.length} کالای فعال)
${productLines}
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600',
    },
  });
}
