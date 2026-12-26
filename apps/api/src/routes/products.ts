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
import { cachedCatalogRead } from '../lib/catalog-cache';
import { productQuerySchema, limitQuerySchema, idParamSchema, reviewSchema, stockAlertSchema } from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { conflict, notFound } from '../lib/errors';
import { approvedReviews, displayName, reviewSelect, searchFilter } from '../lib/catalog';

const LIST_CACHE_TTL_MS = 30_000;
const TAXONOMY_CACHE_TTL_MS = 60_000;
const SHORT_CACHE_CONTROL = 'public, max-age=30, stale-while-revalidate=120';
const TAXONOMY_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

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

/** Public product catalog, filtering, related items and authenticated reviews. */
export const productRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /products
  fastify.get('/', async (request, reply) => {
    const q = parse(productQuerySchema, request.query);
    const { page, limit, ...filterKey } = q;
    const cacheKey = `list:${JSON.stringify(filterKey)}`;

    try {
      const products = await cachedCatalogRead(cacheKey, LIST_CACHE_TTL_MS, async () => {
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
        // Prisma JSON fields match the shared catalog at runtime; filtering here
        // keeps discounted-price semantics identical to demo and offline reads.
        return filterProducts(rows as unknown as Product[], q);
      });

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
          // Migrated WooCommerce slugs are stored on `slug`; public URLs keep working.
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

  // POST /products/:id/reviews (auth) — creates a pending review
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
  });

  // POST /products/:id/stock-alert (public, rate-limited) — SMS notification when OOS item returns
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
