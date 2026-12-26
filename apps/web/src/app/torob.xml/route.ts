import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

/**
 * Torob (ترب) product feed — registered in the Torob seller panel.
 * Prices (Toman) and stock sync automatically from Sepidar.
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

function toTorobXml(products: Product[], base: string): string {
  const items = products
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
    .map((p) => {
      const price = Math.round(effectivePrice(p));
      const listPrice = Math.round(p.price);
      const oldPrice = price < listPrice ? listPrice : null;
      const image = p.images[0]?.trim() ?? '';
      const absoluteImage = image ? (image.startsWith('http') ? image : `${base}${image}`) : '';
      const categoryLabel = categoryForRawName(p.category)?.name ?? p.category;
      const url = `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`;

      return [
        '  <product>',
        `    <product_id>${escapeXml(p.sku ?? p.id)}</product_id>`,
        `    <title>${escapeXml(p.name)}</title>`,
        `    <category>${escapeXml(categoryLabel)}</category>`,
        `    <price>${price}</price>`,
        ...(oldPrice ? [`    <old_price>${oldPrice}</old_price>`] : []),
        `    <availability>${p.stock > 0 ? 'instock' : 'outofstock'}</availability>`,
        ...(p.brand ? [`    <brand>${escapeXml(p.brand)}</brand>`] : []),
        '    <guarantee>تضمین اصالت و سلامت فیزیکی کالا</guarantee>',
        ...(absoluteImage ? [`    <image_link>${escapeXml(absoluteImage)}</image_link>`] : []),
        `    <url>${escapeXml(url)}</url>`,
        '  </product>',
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<products>
${items}
</products>`;
}

export async function GET() {
  const base = siteUrl();
  const { data: products } = await getAllProducts();
  return new Response(toTorobXml(products, base), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=600, stale-while-revalidate=3600',
    },
  });
}
