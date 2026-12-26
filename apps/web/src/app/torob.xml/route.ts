import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';
import { escapeXml } from '@/lib/xml';

/**
 * Torob (ترب) XML product feed (`/torob.xml`) — complemented by Torob Product API v3 (`/api/torob/products`).
 * Prices (Toman) and stock sync automatically from Sepidar.
 */

export const dynamic = 'force-dynamic';

function toTorobXml(products: Product[], base: string): string {
  const items = products
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0))
    .map((p) => {
      const price = Math.round(effectivePrice(p));
      const listPrice = Math.round(p.price);
      const oldPrice = price < listPrice ? listPrice : null;
      const absImage = (img: string) => (img.startsWith('http') ? img : `${base}${img}`);
      const images = p.images.map((img) => img.trim()).filter(Boolean).map(absImage);
      const categoryLabel = categoryForRawName(p.category)?.name ?? p.category;
      const url = `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`;
      const guarantee = p.warranties?.[0]?.title?.trim() || 'تضمین اصالت و سلامت فیزیکی کالا';

      return [
        '  <product>',
        `    <product_id>${escapeXml(p.sku ?? p.id)}</product_id>`,
        `    <page_unique>${escapeXml(p.sku ?? p.id)}</page_unique>`,
        `    <title>${escapeXml(p.name)}</title>`,
        `    <category_name>${escapeXml(categoryLabel)}</category_name>`,
        `    <category>${escapeXml(categoryLabel)}</category>`,
        `    <current_price>${price}</current_price>`,
        `    <price>${price}</price>`,
        ...(oldPrice ? [`    <old_price>${oldPrice}</old_price>`] : []),
        `    <availability>${p.stock > 0 ? 'instock' : 'outofstock'}</availability>`,
        ...(p.brand ? [`    <brand>${escapeXml(p.brand)}</brand>`] : []),
        `    <guarantee>${escapeXml(guarantee)}</guarantee>`,
        ...(images[0] ? [`    <image_link>${escapeXml(images[0])}</image_link>`] : []),
        ...(images.length > 1
          ? [
              '    <image_links>',
              ...images.slice(0, 6).map((img) => `      <image>${escapeXml(img)}</image>`),
              '    </image_links>',
            ]
          : []),
        `    <page_url>${escapeXml(url)}</page_url>`,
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
