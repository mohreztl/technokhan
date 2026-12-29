import { NextResponse, type NextRequest } from 'next/server';
import { categoryForRawName, effectivePrice, type Product } from '@technokhan/shared';

const PAGE_SIZE = 100;

export interface TorobApiV3Product {
  page_unique: string;
  page_url: string;
  title: string;
  subtitle?: string;
  current_price: number;
  old_price?: number;
  availability: boolean;
  category_name?: string;
  image_links: string[];
  spec: Record<string, string>;
  guarantee?: string;
  short_desc?: string;
  date_added: string;
  date_updated: string;
}

export interface TorobApiV3Response {
  api_version: 'torob_api_v3';
  current_page: number | null;
  total: number;
  max_pages: number;
  next_cursor: string | null;
  products: TorobApiV3Product[];
}

function toIsoTimestamp(value: string | Date | undefined | null, fallbackIso: string): string {
  if (!value) return fallbackIso;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? fallbackIso : date.toISOString();
}

function normalizeLookupUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    const cleanPath = decodeURIComponent(u.pathname).replace(/\/+$/, '');
    return `${u.origin.toLowerCase()}${cleanPath}`;
  } catch {
    return trimmed.replace(/\/+$/, '').toLowerCase();
  }
}

export function serializeTorobV3Product(p: Product, base: string, nowIso: string): TorobApiV3Product {
  const currentPrice = Math.round(effectivePrice(p));
  const listPrice = Math.round(p.price);
  const absImage = (img: string) => (img.startsWith('http') ? img : `${base}${img.startsWith('/') ? '' : '/'}${img}`);
  const images = p.images.map((i) => i.trim()).filter(Boolean).map(absImage);
  const categoryName = (categoryForRawName(p.category)?.name ?? p.category ?? '').trim();

  const spec: Record<string, string> = {};
  if (p.brand) spec['برند'] = p.brand;
  if (p.sku) spec['کد کالا'] = p.sku;
  if (Array.isArray(p.specifications)) {
    for (const row of p.specifications.slice(0, 12)) {
      if (row.label && row.value) spec[row.label] = row.value;
    }
  }

  const dateAdded = toIsoTimestamp(p.createdAt, nowIso);
  const dateUpdated = toIsoTimestamp(p.updatedAt ?? p.createdAt, dateAdded);
  const shortDesc = (p.shortDescription || p.seoDescription || '').trim().slice(0, 500);
  const subtitle = p.nameEn && !/^product-\d+$/i.test(p.nameEn) ? p.nameEn.trim().slice(0, 500) : undefined;
  const guarantee = (p.warranties?.[0]?.title?.trim() || 'تضمین اصالت و سلامت فیزیکی کالا').slice(0, 200);

  return {
    page_unique: String(p.sku ?? p.id).slice(0, 200),
    page_url: `${base}/product/${encodeURIComponent(p.slug ?? p.id)}`.slice(0, 1500),
    title: p.name.slice(0, 500),
    ...(subtitle ? { subtitle } : {}),
    current_price: currentPrice,
    ...(currentPrice < listPrice ? { old_price: listPrice } : {}),
    availability: Boolean(p.stock > 0 && currentPrice > 0),
    ...(categoryName ? { category_name: categoryName.slice(0, 200) } : {}),
    image_links: images.length > 0 ? images.slice(0, 6).map((u) => u.slice(0, 1000)) : [`${base}/og-image.png`],
    spec,
    guarantee,
    ...(shortDesc ? { short_desc: shortDesc } : {}),
    date_added: dateAdded,
    date_updated: dateUpdated,
  };
}

export function filterEligibleTorobProducts(all: Product[]): Product[] {
  return all.filter((p) => p.isActive !== false && effectivePrice(p) > 0 && !(p.slug ?? '').includes('%'));
}

export function evaluateTorobV3Post(
  body: unknown,
  allProducts: Product[],
  base: string
): { status: 200; data: TorobApiV3Response } | { status: 400; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { status: 400, error: 'request body must be a JSON object' };
  }

  const req = body as Record<string, unknown>;
  const keys = Object.keys(req);
  if (keys.length === 0) {
    return { status: 400, error: 'request body cannot be empty' };
  }

  const nowIso = new Date().toISOString();
  const eligible = filterEligibleTorobProducts(allProducts);
  const serialized = eligible.map((p) => serializeTorobV3Product(p, base, nowIso));

  // Mode 1: Lookup by page_urls
  if ('page_urls' in req) {
    if (!Array.isArray(req.page_urls) || req.page_urls.length === 0 || !req.page_urls.every((u) => typeof u === 'string' && u.trim().length > 0)) {
      return { status: 400, error: 'page_urls must be a non-empty list of URLs' };
    }
    const wanted = new Set(req.page_urls.map((u) => normalizeLookupUrl(u)));
    const matched = serialized.filter((item) => wanted.has(normalizeLookupUrl(item.page_url)));
    return {
      status: 200,
      data: {
        api_version: 'torob_api_v3',
        current_page: 1,
        total: matched.length,
        max_pages: matched.length > 0 ? 1 : 0,
        next_cursor: null,
        products: matched,
      },
    };
  }

  // Mode 2: Lookup by page_uniques
  if ('page_uniques' in req) {
    if (!Array.isArray(req.page_uniques) || req.page_uniques.length === 0 || !req.page_uniques.every((id) => typeof id === 'string' && id.trim().length > 0)) {
      return { status: 400, error: 'page_uniques must be a non-empty list of strings' };
    }
    const wanted = new Set(req.page_uniques.map((id) => id.trim()));
    const matched = serialized.filter((item) => wanted.has(item.page_unique));
    return {
      status: 200,
      data: {
        api_version: 'torob_api_v3',
        current_page: 1,
        total: matched.length,
        max_pages: matched.length > 0 ? 1 : 0,
        next_cursor: null,
        products: matched,
      },
    };
  }

  // Modes 3 & 4 require `sort`
  const sort = req.sort;
  if (typeof sort !== 'string' || !sort.trim()) {
    return { status: 400, error: 'sort parameter is not provided' };
  }

  // Mode 4: Cursor-based pagination (`sort: "product_id_desc"` + optional `cursor`)
  if (sort === 'product_id_desc') {
    if ('page' in req || 'limit' in req || 'size' in req) {
      return { status: 400, error: 'page, limit, and size are not allowed with product_id_desc cursor pagination' };
    }
    if ('cursor' in req && req.cursor !== null && req.cursor !== undefined && typeof req.cursor !== 'string') {
      return { status: 400, error: 'cursor must be a string' };
    }
    const sorted = [...serialized].sort((a, b) => b.page_unique.localeCompare(a.page_unique));
    const cursor = typeof req.cursor === 'string' && req.cursor.trim() ? req.cursor.trim() : null;
    let startIdx = 0;
    if (cursor) {
      const idx = sorted.findIndex((p) => p.page_unique === cursor);
      startIdx = idx >= 0 ? idx + 1 : sorted.findIndex((p) => p.page_unique.localeCompare(cursor) < 0);
      if (startIdx < 0) startIdx = sorted.length;
    }
    const slice = sorted.slice(startIdx, startIdx + PAGE_SIZE);
    const hasMore = startIdx + slice.length < sorted.length;
    const nextCursor = hasMore && slice.length > 0 ? slice[slice.length - 1]!.page_unique : null;

    return {
      status: 200,
      data: {
        api_version: 'torob_api_v3',
        current_page: null,
        total: sorted.length,
        max_pages: Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)),
        next_cursor: nextCursor,
        products: slice,
      },
    };
  }

  // Mode 3: Page-based pagination (`page` >= 1 + `sort`: date_added_desc | date_updated_desc)
  if (sort !== 'date_added_desc' && sort !== 'date_updated_desc') {
    return { status: 400, error: `unsupported sort parameter: ${sort}` };
  }
  if (!('page' in req)) {
    return { status: 400, error: 'page parameter is not provided' };
  }
  const page = typeof req.page === 'number' ? req.page : typeof req.page === 'string' && /^\d+$/.test(req.page) ? Number(req.page) : NaN;
  if (!Number.isInteger(page) || page < 1) {
    return { status: 400, error: 'page must be a positive integer starting at 1' };
  }

  const sorted = [...serialized].sort((a, b) => {
    const aTime = Date.parse(sort === 'date_updated_desc' ? a.date_updated : a.date_added) || 0;
    const bTime = Date.parse(sort === 'date_updated_desc' ? b.date_updated : b.date_added) || 0;
    if (bTime !== aTime) return bTime - aTime;
    return b.page_unique.localeCompare(a.page_unique);
  });

  const total = sorted.length;
  const maxPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const slice = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return {
    status: 200,
    data: {
      api_version: 'torob_api_v3',
      current_page: page,
      total,
      max_pages: maxPages,
      next_cursor: null,
      products: slice,
    },
  };
}

export async function handleTorobV3Post(request: NextRequest, allProducts: Product[], base: string) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 });
  }

  const result = evaluateTorobV3Post(body, allProducts, base);
  if (result.status === 400) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(result.data, {
    headers: {
      'Cache-Control': 'public, max-age=120, s-maxage=120, stale-while-revalidate=600',
    },
  });
}

export function handleTorobV3Get(request: NextRequest, allProducts: Product[], base: string) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
  const sort = sp.get('sort') === 'date_updated_desc' ? 'date_updated_desc' : 'date_added_desc';
  const result = evaluateTorobV3Post({ page, sort }, allProducts, base);
  if (result.status === 400) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result.data, {
    headers: {
      'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=1800',
    },
  });
}
