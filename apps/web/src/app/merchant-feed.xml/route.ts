import { APP_DESCRIPTION, APP_NAME, SHIPPING, categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

/**
 * Google Merchant Center RSS 2.0 product feed (`/merchant-feed.xml`).
 * Uses ISO currency `IRR` (Toman × 10) matching Schema.org Product offers.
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

function toMerchantXml(products: Product[], base: string): string {
  const items = products
    .filter((p) => p.isActive !== false && p.price > 0 && !(p.slug ?? '').includes('%'))
    .map((p) => {
      const rialPrice = Math.round(effectivePrice(p) * 10);
      const rialListPrice = Math.round(p.price * 10);
      const shippingRial = effectivePrice(p) >= SHIPPING.freeThreshold ? 0 : Math.round(SHIPPING.cost * 10);
      const image = p.images[0]?.trim() ?? '';
      const absoluteImage = image ? (image.startsWith('http') ? image : `${base}${image}`) : `${base}/og-image.png`;
      const categoryLabel = categoryForRawName(p.category)?.name ?? p.category;
      const url = `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`;
      const desc = (p.seoDescription ?? p.shortDescription ?? p.description)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500);

      return [
        '    <item>',
        `      <g:id>${escapeXml(p.sku ?? p.id)}</g:id>`,
        `      <g:title>${escapeXml(p.name)}</g:title>`,
        `      <g:description>${escapeXml(desc)}</g:description>`,
        `      <g:link>${escapeXml(url)}</g:link>`,
        `      <g:image_link>${escapeXml(absoluteImage)}</g:image_link>`,
        `      <g:condition>new</g:condition>`,
        `      <g:availability>${p.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>`,
        `      <g:price>${rialListPrice} IRR</g:price>`,
        ...(rialPrice < rialListPrice ? [`      <g:sale_price>${rialPrice} IRR</g:sale_price>`] : []),
        `      <g:brand>${escapeXml(p.brand || 'TechnoKhan')}</g:brand>`,
        `      <g:mpn>${escapeXml(p.sku ?? p.id)}</g:mpn>`,
        `      <g:identifier_exists>no</g:identifier_exists>`,
        `      <g:product_type>${escapeXml(categoryLabel)}</g:product_type>`,
        '      <g:shipping>',
        '        <g:country>IR</g:country>',
        `        <g:price>${shippingRial} IRR</g:price>`,
        '      </g:shipping>',
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escapeXml(APP_NAME)}</title>
    <link>${escapeXml(base)}</link>
    <description>${escapeXml(APP_DESCRIPTION)}</description>
${items}
  </channel>
</rss>`;
}

export async function GET() {
  const base = siteUrl();
  const { data: products } = await getAllProducts();
  return new Response(toMerchantXml(products, base), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=900, s-maxage=900, stale-while-revalidate=3600',
    },
  });
}
