import { NextResponse, type NextRequest } from 'next/server';
import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/**
 * Official Torob Product API v3 paginated JSON endpoint (`/api/torob/products?page=1&limit=100`).
 * Supports instant price/stock indexing in the Torob Seller Panel alongside `/torob.xml`.
 */
export async function GET(request: NextRequest) {
  const base = siteUrl();
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(sp.get('limit') || '100', 10) || 100));

  const { data: all } = await getAllProducts();
  const eligible = all
    .filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'))
    .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0));

  const count = eligible.length;
  const maxPages = Math.max(1, Math.ceil(count / limit));
  const slice = eligible.slice((page - 1) * limit, page * limit);

  const absImage = (img: string) => (img.startsWith('http') ? img : `${base}${img}`);

  const products = slice.map((p: Product) => {
    const currentPrice = Math.round(effectivePrice(p));
    const listPrice = Math.round(p.price);
    const images = p.images.map((i) => i.trim()).filter(Boolean).map(absImage);
    const categoryName = categoryForRawName(p.category)?.name ?? p.category;
    const spec: Record<string, string> = {};
    if (p.brand) spec['برند'] = p.brand;
    if (p.sku) spec['کد کالا'] = p.sku;
    if (Array.isArray(p.specifications)) {
      for (const row of p.specifications.slice(0, 12)) {
        if (row.label && row.value) spec[row.label] = row.value;
      }
    }

    return {
      page_unique: p.sku ?? p.id,
      page_url: `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`,
      title: p.name,
      subtitle: p.nameEn && !/^product-\d+$/i.test(p.nameEn) ? p.nameEn : undefined,
      current_price: currentPrice,
      old_price: currentPrice < listPrice ? listPrice : undefined,
      availability: p.stock > 0 ? 'instock' : 'outofstock',
      category_name: categoryName,
      guarantee: p.warranties?.[0]?.title?.trim() || 'تضمین اصالت و سلامت فیزیکی کالا',
      image_link: images[0] || `${base}/og-image.png`,
      image_links: images.slice(0, 6),
      short_desc: (p.shortDescription || p.seoDescription || '').slice(0, 300),
      spec,
    };
  });

  return NextResponse.json(
    {
      count,
      max_pages: maxPages,
      page,
      products,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=600, s-maxage=600, stale-while-revalidate=3600',
      },
    }
  );
}
