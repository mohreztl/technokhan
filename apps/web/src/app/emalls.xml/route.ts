import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

/**
 * Emalls (ایمالز) standard XML product feed (`/emalls.xml`).
 * Prices are reported in Toman with live availability from Sepidar.
 */

export const dynamic = 'force-dynamic';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toEmallsXml(products: Product[], base: string): string {
  const items = products
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
    .map((p) => {
      const price = Math.round(effectivePrice(p));
      const oldPrice = Math.round(p.price);
      const image = p.images[0]?.trim() ?? '';
      const absoluteImage = image ? (image.startsWith('http') ? image : `${base}${image}`) : '';
      const categoryLabel = categoryForRawName(p.category)?.name ?? p.category;
      const url = `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`;

      return [
        '  <item>',
        `    <id>${escapeXml(p.sku ?? p.id)}</id>`,
        `    <title>${escapeXml(p.name)}</title>`,
        `    <price>${price}</price>`,
        ...(price < oldPrice ? [`    <old_price>${oldPrice}</old_price>`] : []),
        `    <category>${escapeXml(categoryLabel)}</category>`,
        ...(p.brand ? [`    <brand>${escapeXml(p.brand)}</brand>`] : []),
        `    <is_available>${p.stock > 0 ? 'true' : 'false'}</is_available>`,
        '    <guarantee>اصالت و سلامت فیزیکی تکنو خان</guarantee>',
        ...(absoluteImage ? [`    <image>${escapeXml(absoluteImage)}</image>`] : []),
        `    <url>${escapeXml(url)}</url>`,
        '  </item>',
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<items>
${items}
</items>`;
}

export async function GET() {
  const base = siteUrl();
  const { data: products } = await getAllProducts();
  return new Response(toEmallsXml(products, base), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=600, stale-while-revalidate=3600',
    },
  });
}
