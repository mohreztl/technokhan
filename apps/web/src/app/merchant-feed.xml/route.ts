import { APP_DESCRIPTION, APP_NAME, SHIPPING, categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';
import { escapeXml } from '@/lib/xml';

/**
 * Google Merchant Center RSS 2.0 product feed (`/merchant-feed.xml`).
 * Compliant with GMC identifier_exists, google_product_category, and IRR pricing specs.
 */

export const dynamic = 'force-dynamic';

const GMC_CATEGORY_MAP: Record<string, string> = {
  'cables-chargers': 'Electronics > Electronics Accessories > Power > Power Adapters & Chargers',
  'car-chargers': 'Electronics > Electronics Accessories > Power > Power Adapters & Chargers',
  'multi-chargers': 'Electronics > Electronics Accessories > Power > Power Strips & Surge Suppressors',
  'phone-cables': 'Electronics > Electronics Accessories > Cables > System & Power Cables',
  'aux-cables': 'Electronics > Electronics Accessories > Cables > Audio & Video Cables',
  'hdmi-cables': 'Electronics > Electronics Accessories > Cables > Audio & Video Cables',
  'adapters-hubs': 'Electronics > Electronics Accessories > Computer Components > USB & FireWire Hubs',
  headphones: 'Electronics > Audio > Audio Components > Headphones & Headsets',
  airpods: 'Electronics > Audio > Audio Components > Headphones & Headsets',
  speakers: 'Electronics > Audio > Audio Components > Speakers',
  powerbank: 'Electronics > Electronics Accessories > Power > Power Bank Batteries',
  batteries: 'Electronics > Electronics Accessories > Power > Batteries',
  smartwatch: 'Electronics > Electronics Accessories > Smart Watches',
  'phone-cases': 'Electronics > Communications > Telephony > Mobile Phone Accessories > Mobile Phone Cases',
  'screen-protector': 'Electronics > Communications > Telephony > Mobile Phone Accessories > Mobile Phone Screen Protectors',
  holders: 'Electronics > Communications > Telephony > Mobile Phone Accessories > Mobile Phone Stands',
  'flash-memory': 'Electronics > Computers > Computer Components > Storage Devices > USB Flash Drives',
  'computer-accessories': 'Electronics > Computers > Computer Accessories',
  gaming: 'Electronics > Video Game Console Accessories',
  gadgets: 'Electronics > Electronics Accessories',
};

function toMerchantXml(products: Product[], base: string): string {
  const items = products
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .map((p) => {
      const rialPrice = Math.round(effectivePrice(p) * 10);
      const rialListPrice = Math.round(p.price * 10);
      const shippingRial = effectivePrice(p) >= SHIPPING.freeThreshold ? 0 : Math.round(SHIPPING.cost * 10);
      const absImage = (img: string) => (img.startsWith('http') ? img : `${base}${img}`);
      const primaryImage = p.images[0]?.trim() ? absImage(p.images[0]!.trim()) : `${base}/og-image.png`;
      const extraImages = p.images
        .slice(1, 5)
        .map((img) => img.trim())
        .filter(Boolean)
        .map(absImage);
      const tax = categoryForRawName(p.category);
      const categoryLabel = tax?.name ?? p.category;
      const gmcCategory = (tax?.slug && GMC_CATEGORY_MAP[tax.slug]) || 'Electronics > Electronics Accessories';
      const url = `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`;
      const desc = (p.seoDescription ?? p.shortDescription ?? p.description)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500);

      const cleanBrand = p.brand?.trim() || '';
      const cleanMpn = p.sku?.trim() || '';
      const hasIdentifiers = Boolean(cleanBrand && cleanMpn);

      return [
        '    <item>',
        `      <g:id>${escapeXml(cleanMpn || p.id)}</g:id>`,
        `      <g:title>${escapeXml(p.name)}</g:title>`,
        `      <g:description>${escapeXml(desc)}</g:description>`,
        `      <g:link>${escapeXml(url)}</g:link>`,
        `      <g:image_link>${escapeXml(primaryImage)}</g:image_link>`,
        ...extraImages.map((img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`),
        `      <g:condition>new</g:condition>`,
        `      <g:availability>${p.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>`,
        `      <g:price>${rialListPrice} IRR</g:price>`,
        ...(rialPrice < rialListPrice ? [`      <g:sale_price>${rialPrice} IRR</g:sale_price>`] : []),
        ...(cleanBrand ? [`      <g:brand>${escapeXml(cleanBrand)}</g:brand>`] : []),
        ...(cleanMpn ? [`      <g:mpn>${escapeXml(cleanMpn)}</g:mpn>`] : []),
        ...(hasIdentifiers ? [] : ['      <g:identifier_exists>no</g:identifier_exists>']),
        `      <g:google_product_category>${escapeXml(gmcCategory)}</g:google_product_category>`,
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
