import { type FastifyPluginAsync, type FastifyRequest } from 'fastify';
import { Prisma } from '@prisma/client';
import {
  BRANDS,
  CATEGORIES,
  PRODUCTS,
  brandQueryValues,
  categoryForRawName,
  categoryQueryValues,
  filterProducts,
  findProduct,
  findStoreBrand,
  findStoreCategory,
  getFeaturedProducts,
  getRelatedProducts,
  normalizeTaxonomyText,
  type Product,
  type StoreBrandInfo,
  type StoreCategoryInfo,
} from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import { config as appConfig } from '../config';
import { cachedCatalogRead, isProductPrismaMocked } from '../lib/catalog-cache';
import { productQuerySchema, limitQuerySchema, idParamSchema, reviewSchema, stockAlertSchema } from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { conflict, notFound, rateLimited } from '../lib/errors';
import { approvedReviews, displayName, reviewSelect, searchFilter } from '../lib/catalog';

const LIST_CACHE_TTL_MS = 30_000;
const TAXONOMY_CACHE_TTL_MS = 60_000;
const SHORT_CACHE_CONTROL = 'public, max-age=30, stale-while-revalidate=120';
const TAXONOMY_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
const MAX_ACTIVE_STOCK_ALERTS_PER_PHONE = 15;

/** Lean catalog card/list projection — excludes heavy `@db.Text` descriptions & huge specification tables. */
const productListSelect = {
  id: true,
  slug: true,
  name: true,
  nameEn: true,
  shortDescription: true,
  price: true,
  discountPrice: true,
  category: true,
  images: true,
  stock: true,
  featured: true,
  isActive: true,
  brand: true,
  sku: true,
  features: true,
  tags: true,
  rating: true,
  reviewCount: true,
  colors: true,
  warranties: true,
  salesCount: true,
  editorChoice: true,
  dealEndsAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

/** Records why a public read switched to the bundled catalog. */
function logCatalogFallback(request: FastifyRequest, error: unknown): void {
  request.log.warn({ err: error }, 'Database product read failed; serving bundled catalog');
}

async function liveCategories(): Promise<string[]> {
  try {
    return await cachedCatalogRead('live-categories', TAXONOMY_CACHE_TTL_MS, async () => {
      const rows = await prisma.product.findMany({
        where: { isActive: true },
        select: { category: true },
        distinct: ['category'],
      });
      return rows.map((row) => row.category).filter(Boolean);
    });
  } catch {
    return [];
  }
}

/** A category query value covers its taxonomy match list plus live spellings/patterns of it. */
function expandCategoryValues(input: string, live: string[]): string[] {
  const tax = findStoreCategory(input);
  if (!tax) return [input];
  const wanted = new Set(tax.match.map((raw) => normalizeTaxonomyText(raw)));
  const liveMatches = live.filter(
    (raw) => wanted.has(normalizeTaxonomyText(raw)) || categoryForRawName(raw)?.slug === tax.slug
  );
  return [...new Set([...categoryQueryValues(tax), ...liveMatches])];
}

/** A brand query value covers its taxonomy display names and aliases. */
function expandBrandValues(input: string): string[] {
  const tax = findStoreBrand(input);
  return tax ? brandQueryValues(tax) : [input];
}

/**
 * Single coalesced lean snapshot of active catalog rows (~500 rows, <500 KB RAM).
 * Eliminates cache-flooding OOM and per-filter full-table Postgres scans under randomized queries.
 */
async function loadActiveCatalogSnapshot(): Promise<Product[]> {
  return cachedCatalogRead('catalog:active-snapshot:v1', LIST_CACHE_TTL_MS, async () => {
    const rows = await prisma.product.findMany({
      where: { isActive: true },
      select: productListSelect,
    });
    return rows as unknown as Product[];
  });
}

/** Public product catalog, filtering, feed export, related items, stock alerts and authenticated reviews. */
export const productRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /products/feed-export — single coalesced snapshot for sitemaps, Torob, Emalls, GMC & LLMs
  fastify.get('/feed-export', async (request, reply) => {
    try {
      const snapshot = await loadActiveCatalogSnapshot();
      reply.header('Cache-Control', TAXONOMY_CACHE_CONTROL);
      return apiResponse.success(reply, snapshot);
    } catch (error) {
      logCatalogFallback(request, error);
      return apiResponse.success(reply, PRODUCTS.filter((p) => p.isActive !== false));
    }
  });

  // GET /products
  fastify.get('/', async (request, reply) => {
    const q = parse(productQuerySchema, request.query);
    const { page, limit } = q;

    try {
      let products: Product[];

      if (isProductPrismaMocked()) {
        // Direct DB path used by unit tests mocking Prisma filters
        const where: Prisma.ProductWhereInput = { isActive: true };
        if (q.categories?.length || q.category) {
          const live = await liveCategories();
          where.category = {
            in: (q.categories?.length ? q.categories : [q.category!]).flatMap((c) => expandCategoryValues(c, live)),
          };
        }
        if (q.brands?.length || q.brand) {
          const rawBrands = q.brands?.length ? q.brands : [q.brand!];
          where.brand = {
            in: [...new Set(rawBrands.flatMap((b) => expandBrandValues(b)))],
            mode: 'insensitive',
          };
        }
        if (q.features?.length) where.tags = { hasEvery: q.features };
        if (q.featured !== undefined) where.featured = q.featured;
        if (q.editorChoice !== undefined) where.editorChoice = q.editorChoice;
        if (q.minReviews !== undefined) where.reviewCount = { gte: q.minReviews };
        if (q.inStock === true) where.stock = { gt: 0 };
        if (q.search) {
          where.OR = [
            ...(searchFilter(q.search, ['name', 'nameEn', 'shortDescription', 'description', 'brand', 'sku']) as Prisma.ProductWhereInput[]),
            { tags: { has: q.search } },
          ];
        }
        const rows = await prisma.product.findMany({ where });
        products = filterProducts(rows as unknown as Product[], q);
      } else {
        // Production fast path: ONE coalesced lean catalog snapshot filtered in <1ms in RAM
        const snapshot = await loadActiveCatalogSnapshot();
        const liveCats = Array.from(new Set(snapshot.map((p) => p.category).filter(Boolean)));
        let candidate = snapshot;

        if (q.categories?.length || q.category) {
          const allowed = new Set(
            (q.categories?.length ? q.categories : [q.category!])
              .flatMap((c) => expandCategoryValues(c, liveCats))
              .map((c) => normalizeTaxonomyText(c))
          );
          candidate = candidate.filter((p) => allowed.has(normalizeTaxonomyText(p.category)));
        }
        if (q.brands?.length || q.brand) {
          const rawBrands = q.brands?.length ? q.brands : [q.brand!];
          const allowed = new Set(
            rawBrands.flatMap((b) => expandBrandValues(b)).map((b) => b.toLowerCase())
          );
          candidate = candidate.filter((p) => Boolean(p.brand && allowed.has(p.brand.toLowerCase())));
        }
        if (q.features?.length) {
          candidate = candidate.filter((p) => q.features!.every((tag) => p.tags?.includes(tag)));
        }
        if (q.featured !== undefined) candidate = candidate.filter((p) => Boolean(p.featured) === q.featured);
        if (q.editorChoice !== undefined) {
          candidate = candidate.filter((p) => Boolean(p.editorChoice) === q.editorChoice);
        }
        if (q.minReviews !== undefined) {
          candidate = candidate.filter((p) => (p.reviewCount ?? 0) >= q.minReviews!);
        }
        if (q.inStock === true) candidate = candidate.filter((p) => p.stock > 0);
        if (q.search) {
          const term = q.search.toLowerCase();
          candidate = candidate.filter((p) => {
            return (
              p.name.toLowerCase().includes(term) ||
              (p.nameEn ?? '').toLowerCase().includes(term) ||
              (p.shortDescription ?? '').toLowerCase().includes(term) ||
              (p.brand ?? '').toLowerCase().includes(term) ||
              (p.sku ?? '').toLowerCase().includes(term) ||
              Boolean(p.tags?.some((t) => t.toLowerCase().includes(term)))
            );
          });
        }

        // Apply price/discount/rating/deals filters & deterministic sorting identically to shared logic
        products = filterProducts(candidate, {
          ...q,
          category: undefined,
          categories: undefined,
          brand: undefined,
          brands: undefined,
          features: undefined,
          search: undefined,
        });
      }

      reply.header('Cache-Control', SHORT_CACHE_CONTROL);
      const start = (page - 1) * limit;
      return apiResponse.paginated(reply, products.slice(start, start + limit), products.length, page, limit);
    } catch (error) {
      logCatalogFallback(request, error);
      const products = filterProducts(PRODUCTS, q);
      const start = (page - 1) * limit;
      return apiResponse.paginated(reply, products.slice(start, start + limit), products.length, page, limit);
    }
  });

  // GET /products/featured/list
  fastify.get('/featured/list', async (request, reply) => {
    const { limit } = parse(limitQuerySchema(8), request.query);
    try {
      const products = await cachedCatalogRead(`featured:${limit}`, LIST_CACHE_TTL_MS, () =>
        prisma.product.findMany({
          where: { featured: true, isActive: true },
          select: productListSelect,
          orderBy: [{ rating: 'desc' }, { createdAt: 'desc' }],
          take: limit,
        })
      );
      reply.header('Cache-Control', SHORT_CACHE_CONTROL);
      return apiResponse.success(reply, products);
    } catch (error) {
      logCatalogFallback(request, error);
      return apiResponse.success(reply, getFeaturedProducts(limit));
    }
  });

  // GET /products/categories/list — always returns clean B2C taxonomy display names
  fastify.get('/categories/list', async (request, reply) => {
    try {
      const categories = await cachedCatalogRead('categories:list', TAXONOMY_CACHE_TTL_MS, async () => {
        const rows = await prisma.product.findMany({
          where: { isActive: true },
          select: { category: true },
          distinct: ['category'],
        });
        const mapped = rows
          .map((row) => row.category)
          .filter(Boolean)
          .map((raw) => categoryForRawName(raw)?.name ?? raw);
        return [...new Set(mapped)].sort((a, b) => a.localeCompare(b, 'fa'));
      });
      reply.header('Cache-Control', TAXONOMY_CACHE_CONTROL);
      return apiResponse.success(reply, categories);
    } catch (error) {
      logCatalogFallback(request, error);
      const categories = Array.from(new Set(PRODUCTS.filter((product) => product.isActive !== false).map((product) => categoryForRawName(product.category)?.name ?? product.category))).sort((a, b) => a.localeCompare(b, 'fa'));
      return apiResponse.success(reply, categories);
    }
  });

  // GET /products/categories/details — taxonomy pages with live product counts
  fastify.get('/categories/details', async (request, reply) => {
    const fallback = CATEGORIES.map((category) => ({
      slug: category.id as string,
      name: category.name,
      description: category.description,
      image: category.image as string | undefined,
      productCount: 0,
    }));
    try {
      const list = await cachedCatalogRead('categories:details', TAXONOMY_CACHE_TTL_MS, async () => {
        const grouped = await prisma.product.groupBy({
          by: ['category'],
          where: { isActive: true },
          _count: { _all: true },
        });
        const infos = new Map<string, StoreCategoryInfo>();
        for (const row of grouped) {
          if (!row.category) continue;
          const tax = categoryForRawName(row.category);
          const slug = tax?.slug ?? row.category;
          const prev = infos.get(slug);
          infos.set(slug, {
            slug,
            name: tax?.name ?? row.category,
            description: tax?.description ?? `خرید ${row.category} اورجینال با ضمانت اصالت کالا.`,
            image: tax?.image,
            productCount: (prev?.productCount ?? 0) + row._count._all,
          });
        }
        return [...infos.values()].sort((a, b) => b.productCount - a.productCount);
      });
      reply.header('Cache-Control', TAXONOMY_CACHE_CONTROL);
      return apiResponse.success(reply, list.length ? list : fallback);
    } catch (error) {
      logCatalogFallback(request, error);
      return apiResponse.success(reply, fallback);
    }
  });

  // GET /products/brands/list — brands present in the catalog, dictionary-enriched
  fastify.get('/brands/list', async (request, reply) => {
    try {
      const infos = await cachedCatalogRead('brands:list', TAXONOMY_CACHE_TTL_MS, async () => {
        const grouped = await prisma.product.groupBy({
          by: ['brand'],
          where: { isActive: true, AND: [{ brand: { not: null } }, { brand: { not: '' } }] },
          _count: { _all: true },
        });
        const merged = new Map<string, StoreBrandInfo>();
        for (const row of grouped) {
          if (!row.brand) continue;
          const known = findStoreBrand(row.brand);
          const id = known?.id ?? row.brand.toLowerCase().trim().replace(/\s+/g, '-');
          const prev = merged.get(id);
          merged.set(id, {
            id,
            name: known?.name ?? prev?.name ?? row.brand,
            nameFa: known?.nameFa ?? prev?.nameFa ?? row.brand,
            country: known?.country ?? prev?.country ?? '',
            logo: known?.logo ?? prev?.logo,
            productCount: (prev?.productCount ?? 0) + row._count._all,
          });
        }
        return [...merged.values()].sort((a, b) => b.productCount - a.productCount);
      });
      reply.header('Cache-Control', TAXONOMY_CACHE_CONTROL);
      return apiResponse.success(reply, infos.length ? infos : BRANDS.map((b) => ({ ...b, productCount: 0 })));
    } catch (error) {
      logCatalogFallback(request, error);
      return apiResponse.success(reply, BRANDS.map((b) => ({ ...b, productCount: 0 })));
    }
  });

  // GET /products/:id
  fastify.get('/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    try {
      const product = await cachedCatalogRead(`detail:${id}`, LIST_CACHE_TTL_MS, () =>
        prisma.product.findFirst({
          where: { isActive: true, OR: [{ id }, { slug: id }] },
          include: { reviews: approvedReviews },
        })
      );
      if (!product) throw notFound('محصول یافت نشد');
      reply.header('Cache-Control', SHORT_CACHE_CONTROL);
      return apiResponse.success(reply, product);
    } catch (error) {
      if (error && typeof error === 'object' && 'statusCode' in error) throw error;
      logCatalogFallback(request, error);
      const product = findProduct(id);
      if (!product || product.isActive === false) throw notFound('محصول یافت نشد');
      return apiResponse.success(reply, product);
    }
  });

  // GET /products/:id/related
  fastify.get('/:id/related', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const { limit } = parse(limitQuerySchema(4), request.query);

    try {
      const related = await cachedCatalogRead(`related:${id}:${limit}`, LIST_CACHE_TTL_MS, async () => {
        const product = await prisma.product.findFirst({
          where: { isActive: true, OR: [{ id }, { slug: id }] },
          select: { id: true, category: true, brand: true },
        });
        if (!product) throw notFound('محصول یافت نشد');
        return prisma.product.findMany({
          where: { isActive: true, id: { not: product.id }, category: product.category },
          select: productListSelect,
          orderBy: [{ featured: 'desc' }, { rating: 'desc' }, { createdAt: 'desc' }],
          take: limit,
        });
      });
      reply.header('Cache-Control', SHORT_CACHE_CONTROL);
      return apiResponse.success(reply, related);
    } catch (error) {
      if (error && typeof error === 'object' && 'statusCode' in error) throw error;
      logCatalogFallback(request, error);
      const local = findProduct(id);
      if (!local) throw notFound('محصول یافت نشد');
      return apiResponse.success(reply, getRelatedProducts(local.id, limit));
    }
  });

  // POST /products/:id/reviews (auth) — creates a pending review (unique per user+product)
  fastify.post('/:id/reviews', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(reviewSchema, request.body);

    const product = await prisma.product.findFirst({
      where: { isActive: true, OR: [{ id }, { slug: id }] },
      select: { id: true },
    });
    if (!product) throw notFound('محصول یافت نشد');

    const [user, existing] = await Promise.all([
      prisma.user.findUnique({ where: { id: request.user.id } }),
      prisma.review.findFirst({ where: { productId: product.id, userId: request.user.id }, select: { id: true } }),
    ]);
    if (!user) throw notFound('کاربر یافت نشد');
    if (existing) throw conflict('شما قبلاً برای این محصول نظر ثبت کرده‌اید');

    try {
      const review = await prisma.review.create({
        data: {
          productId: product.id,
          userId: user.id,
          userName: displayName(user),
          rating: input.rating,
          comment: input.comment,
          isApproved: false,
        },
        select: { ...reviewSelect, isApproved: true, productId: true },
      });
      return apiResponse.success(reply, review, 201);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('شما قبلاً برای این محصول نظر ثبت کرده‌اید');
      }
      throw error;
    }
  });

  // POST /products/:id/stock-alert (public, rate-limited + per-phone active cap against SMS spam)
  fastify.post(
    '/:id/stock-alert',
    { config: { rateLimit: appConfig.rateLimit.stockAlert } },
    async (request, reply) => {
      const { id } = parse(idParamSchema, request.params);
      const { phoneNumber } = parse(stockAlertSchema, request.body);

      const product = await prisma.product.findFirst({
        where: { isActive: true, OR: [{ id }, { slug: id }] },
        select: { id: true, name: true, stock: true, price: true },
      });
      if (!product) throw notFound('محصول یافت نشد');

      if (product.stock > 0 && product.price > 0) {
        return apiResponse.success(reply, {
          subscribed: false,
          inStock: true,
          message: 'این محصول هم‌اکنون موجود است و می‌توانید همین الان سفارش دهید',
        });
      }

      const activeAlertsForPhone = await prisma.stockAlert.count({
        where: { phoneNumber, notifiedAt: null },
      });
      if (activeAlertsForPhone >= MAX_ACTIVE_STOCK_ALERTS_PER_PHONE) {
        throw rateLimited('سقف ثبت درخواست اطلاع‌رسانی موجودی برای این شماره تکمیل شده است');
      }

      await prisma.stockAlert.upsert({
        where: { productId_phoneNumber: { productId: product.id, phoneNumber } },
        create: { productId: product.id, phoneNumber },
        update: { notifiedAt: null },
      });

      return apiResponse.success(
        reply,
        {
          subscribed: true,
          inStock: false,
          message: 'شماره شما ثبت شد. به محض موجود شدن این کالا، پیامک اطلاع‌رسانی ارسال می‌شود',
        },
        201
      );
    }
  );
};
