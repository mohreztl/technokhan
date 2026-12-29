import { FastifyPluginAsync } from 'fastify';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { slugify, type AdminDashboardStats } from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import {
  adminArticleQuerySchema,
  adminArticleSchema,
  adminArticleUpdateSchema,
  adminMessageQuerySchema,
  adminOrderQuerySchema,
  adminProductQuerySchema,
  adminProductSchema,
  adminProductUpdateSchema,
  adminReviewQuerySchema,
  adminUserQuerySchema,
  couponSchema,
  couponUpdateSchema,
  idParamSchema,
  siteSettingsSchema,
  updateOrderStatusSchema,
} from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { badRequest, conflict, notFound } from '../lib/errors';
import {
  orderInclude,
  recomputeRating,
  searchFilter,
  stripUndefined,
  toJson,
  userSummarySelect,
} from '../lib/catalog';
import { getSettings, saveSettings } from '../lib/settings';
import { invalidateArticleCache, invalidateCatalogCache } from '../lib/catalog-cache';
import { invalidateAuthUserCache } from '../plugins/auth';
import { IMAGE_MIME_TYPES, saveImage } from '../lib/uploads';
import { sendStatusUpdate } from '../services/sms.service';
import { notifyRestockedProducts } from '../services/stock-alerts';
import { getSepidarScheduleInfo } from '../services/accounting/sepidar-scheduler';
import { runSepidarSync } from '../services/accounting/sepidar-sync';
import { getBasalamScheduleInfo } from '../services/basalam-scheduler';
import { runBasalamSync } from '../services/basalam-sync';
import { BasalamClient } from '../services/basalam.service';
import { config, hasPaymentCredentials, hasSepidarCredentials, hasSmsCredentials } from '../config';
import { recordSlugChangeRedirect } from '../services/seo/redirect-guard';
import { revalidateStorefront, submitUrlsToIndexNow } from '../services/seo/indexing';
import { adminSeoRoutes } from './admin-seo';

type ProductInput = z.infer<typeof adminProductSchema>;

function productData(input: Partial<ProductInput>) {
  return stripUndefined({
    slug: input.slug,
    name: input.name,
    nameEn: input.nameEn,
    description: input.description,
    descriptionEn: input.descriptionEn,
    shortDescription: input.shortDescription,
    seoTitle: input.seoTitle,
    seoDescription: input.seoDescription,
    seoLocked: input.seoLocked,
    price: input.price,
    discountPrice: input.discountPrice,
    category: input.category,
    images: input.images,
    stock: input.stock,
    featured: input.featured,
    isActive: input.isActive,
    brand: input.brand,
    sku: input.sku,
    features: input.features,
    tags: input.tags,
    specifications: toJson(input.specifications),
    colors: toJson(input.colors),
    warranties: toJson(input.warranties),
    editorChoice: input.editorChoice,
    dealEndsAt:
      input.dealEndsAt === undefined
        ? undefined
        : input.dealEndsAt === null
        ? null
        : new Date(input.dealEndsAt),
  });
}

/** slug id from the English name, salted when taken */
async function uniqueId(requested: string | undefined, nameEn: string) {
  if (requested) {
    const exists = await prisma.product.findUnique({ where: { id: requested }, select: { id: true } });
    if (exists) throw conflict('شناسه انتخاب‌شده قبلاً استفاده شده است');
    return requested;
  }
  const base = slugify(nameEn).replace(/[^a-z0-9-]/g, '') || undefined;
  if (!base) return undefined;
  const exists = await prisma.product.findUnique({ where: { id: base }, select: { id: true } });
  return exists ? `${base}-${Math.random().toString(36).slice(2, 6)}` : base;
}

/** Latin slug for an article; Persian-only titles fall back to a generated slug. */
async function uniqueArticleSlug(requested: string | undefined, title: string) {
  if (requested) {
    const exists = await prisma.article.findUnique({ where: { slug: requested }, select: { id: true } });
    if (exists) throw conflict('این اسلاگ قبلاً استفاده شده است');
    return requested;
  }
  const base = slugify(title).replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const candidate = base || `post-${Date.now().toString(36)}`;
  const exists = await prisma.article.findUnique({ where: { slug: candidate }, select: { id: true } });
  return exists ? `${candidate}-${Math.random().toString(36).slice(2, 6)}` : candidate;
}

export const adminRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAdmin);

  // ------------------------------------------------------------------
  // Dashboard
  // ------------------------------------------------------------------
  fastify.get('/dashboard', async (_request, reply) => {
    const [
      users,
      orders,
      products,
      pendingOrders,
      unreadMessages,
      revenueAgg,
      recentOrders,
      inStockProducts,
      lowStockProducts,
      outOfStockProducts,
      pendingReviews,
      pendingStockAlerts,
      settings,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.order.count(),
      prisma.product.count(),
      prisma.order.count({ where: { status: 'pending' } }),
      prisma.contactMessage.count({ where: { isRead: false } }),
      prisma.order.aggregate({ _sum: { totalPrice: true }, where: { paymentStatus: 'paid' } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { ...orderInclude, user: { select: userSummarySelect } },
      }),
      prisma.product.count({ where: { isActive: true, stock: { gt: 0 }, price: { gt: 0 } } }),
      prisma.product.count({ where: { isActive: true, stock: { gt: 0, lte: 3 }, price: { gt: 0 } } }),
      prisma.product.count({ where: { isActive: true, stock: 0 } }),
      prisma.review.count({ where: { isApproved: false, productId: { not: null } } }),
      prisma.stockAlert.count({ where: { notifiedAt: null } }),
      getSettings(),
    ]);

    const stats: AdminDashboardStats = {
      users,
      orders,
      products,
      revenue: revenueAgg._sum.totalPrice ?? 0,
      pendingOrders,
      unreadMessages,
      recentOrders: recentOrders as unknown as AdminDashboardStats['recentOrders'],
      readiness: {
        paymentConfigured: hasPaymentCredentials(),
        paymentProvider: config.payment.provider,
        smsConfigured: hasSmsCredentials(),
        smsPatternConfigured:
          config.sms.provider === 'kavenegar' || config.sms.mellipayamak.otpBodyId > 0,
        sepidarConfigured: hasSepidarCredentials(),
        enamadConfigured: Boolean(settings.enamadHtml),
        samandehiConfigured: Boolean(settings.samandehiHtml),
        inStockProducts,
        lowStockProducts,
        outOfStockProducts,
        pendingReviews,
        pendingStockAlerts,
      },
    };
    return apiResponse.success(reply, stats);
  });

  // ------------------------------------------------------------------
  // Stock Alerts (Back-in-stock subscriptions)
  // ------------------------------------------------------------------
  fastify.get('/stock-alerts', async (request, reply) => {
    const q = parse(adminUserQuerySchema, request.query);
    const where: Prisma.StockAlertWhereInput = q.search
      ? {
          OR: [
            { phoneNumber: { contains: q.search } },
            { product: { name: { contains: q.search, mode: 'insensitive' } } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      prisma.stockAlert.findMany({
        where,
        orderBy: [{ notifiedAt: 'asc' }, { createdAt: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: {
          product: { select: { id: true, slug: true, name: true, images: true, stock: true, price: true } },
        },
      }),
      prisma.stockAlert.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  // ------------------------------------------------------------------
  // Products
  // ------------------------------------------------------------------
  fastify.get('/products', async (request, reply) => {
    const q = parse(adminProductQuerySchema, request.query);
    const where: Prisma.ProductWhereInput = {};
    if (q.category) where.category = q.category;
    if (q.isActive !== undefined) where.isActive = q.isActive;
    if (q.stockStatus === 'in_stock') where.stock = { gt: 0 };
    else if (q.stockStatus === 'low_stock') where.stock = { gt: 0, lte: 3 };
    else if (q.stockStatus === 'out_of_stock') where.stock = 0;
    if (q.search) where.OR = searchFilter(q.search, ['id', 'name', 'nameEn', 'brand', 'sku']) as Prisma.ProductWhereInput[];

    const [items, total] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      prisma.product.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.get('/products/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const product = await prisma.product.findUnique({
      where: { id },
      include: { reviews: { orderBy: { createdAt: 'desc' }, take: 100 }, _count: { select: { orderItems: true } } },
    });
    if (!product) throw notFound('محصول یافت نشد');
    return apiResponse.success(reply, product);
  });

  fastify.post('/products', async (request, reply) => {
    const input = parse(adminProductSchema, request.body);
    const id = await uniqueId(input.id, input.nameEn);
    const product = await prisma.product.create({
      data: { ...(id ? { id } : {}), ...productData(input), rating: 0, reviewCount: 0 } as Prisma.ProductUncheckedCreateInput,
    });
    invalidateCatalogCache();
    if (config.isProduction) {
      const pPath = `/product/${product.slug ?? product.id}`;
      void revalidateStorefront({ tags: ['products'], paths: [pPath, '/shop', '/sitemap.xml'] });
      if (product.isActive) void submitUrlsToIndexNow([pPath]);
    }
    return apiResponse.success(reply, product, 201);
  });

  fastify.put('/products/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(adminProductUpdateSchema, request.body);
    const prev = await prisma.product.findUnique({ where: { id }, select: { slug: true, stock: true } });
    const product = await prisma.product.update({ where: { id }, data: productData(input) });
    if (prev?.slug && product.slug && prev.slug !== product.slug) {
      await recordSlugChangeRedirect('product', prev.slug, product.slug);
    }
    invalidateCatalogCache();
    if (prev && prev.stock <= 0 && product.stock > 0 && product.isActive) {
      void notifyRestockedProducts([product.id]);
    }
    if (config.isProduction) {
      const pPath = `/product/${product.slug ?? product.id}`;
      void revalidateStorefront({
        tags: ['products', `product:${product.slug ?? product.id}`],
        paths: [pPath, '/shop', '/sitemap.xml'],
      });
      if (product.isActive) void submitUrlsToIndexNow([pPath]);
    }
    return apiResponse.success(reply, product);
  });

  // soft delete — order items keep their product reference
  fastify.delete('/products/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const product = await prisma.product.update({ where: { id }, data: { isActive: false, featured: false } });
    invalidateCatalogCache();
    return apiResponse.success(reply, product);
  });

  // ------------------------------------------------------------------
  // Image uploads (stored on the api_uploads volume, mirrored to S3)
  // ------------------------------------------------------------------
  fastify.post('/uploads', async (request, reply) => {
    const file = await request.file().catch((err: { statusCode?: number; code?: string }) => {
      if (err?.statusCode === 413 || err?.code === 'FST_REQ_FILE_TOO_LARGE') throw err;
      return undefined;
    });
    if (!file) throw badRequest('فایلی ارسال نشده است');
    if (!IMAGE_MIME_TYPES.includes(file.mimetype)) {
      throw badRequest('فقط تصویر با فرمت JPG، PNG، WebP، AVIF یا GIF مجاز است');
    }
    const buffer = await file.toBuffer();
    if (buffer.length === 0) throw badRequest('فایل ارسال‌شده خالی است');
    const uploaded = await saveImage({
      buffer,
      filename: file.filename || 'image',
      contentType: file.mimetype,
    });
    return apiResponse.success(reply, { ...uploaded, name: file.filename, size: buffer.length }, 201);
  });

  // ------------------------------------------------------------------
  // Articles (magazine)
  // ------------------------------------------------------------------
  fastify.get('/articles', async (request, reply) => {
    const q = parse(adminArticleQuerySchema, request.query);
    const where: Prisma.ArticleWhereInput = {};
    if (q.category) where.category = q.category;
    if (q.isActive !== undefined) where.isActive = q.isActive === 'true';
    if (q.search) {
      where.OR = [
        { title: { contains: q.search, mode: 'insensitive' } },
        { slug: { contains: q.search, mode: 'insensitive' } },
        { excerpt: { contains: q.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.article.findMany({
        where,
        // content is a heavy Text column — the list only needs summaries
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          category: true,
          coverImage: true,
          tags: true,
          author: true,
          publishedAt: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { publishedAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      prisma.article.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.get('/articles/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const article = await prisma.article.findUnique({ where: { id } });
    if (!article) throw notFound('مقاله یافت نشد');
    return apiResponse.success(reply, article);
  });

  fastify.post('/articles', async (request, reply) => {
    const input = parse(adminArticleSchema, request.body);
    const slug = await uniqueArticleSlug(input.slug, input.title);
    const article = await prisma.article.create({
      data: {
        slug,
        title: input.title,
        excerpt: input.excerpt,
        content: input.content,
        category: input.category,
        coverImage: input.coverImage ?? null,
        tags: input.tags,
        author: input.author,
        ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
        ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
        ...(input.relatedProductIds !== undefined ? { relatedProductIds: input.relatedProductIds } : {}),
        ...(input.faq !== undefined ? { faq: input.faq === null ? Prisma.JsonNull : toJson(input.faq) } : {}),
        ...(input.isAutoGenerated !== undefined ? { isAutoGenerated: input.isAutoGenerated } : {}),
        publishedAt: input.publishedAt ?? new Date(),
        isActive: input.isActive,
      },
    });
    invalidateArticleCache();
    if (config.isProduction) {
      const aPath = `/blog/${article.slug}`;
      void revalidateStorefront({ tags: ['articles'], paths: [aPath, '/blog', '/', '/sitemap.xml'] });
      if (article.isActive) void submitUrlsToIndexNow([aPath]);
    }
    return apiResponse.success(reply, article, 201);
  });

  fastify.put('/articles/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(adminArticleUpdateSchema, request.body);

    const existing = await prisma.article.findUnique({ where: { id }, select: { id: true, slug: true } });
    if (!existing) throw notFound('مقاله یافت نشد');
    if (input.slug && input.slug !== existing.slug) {
      const taken = await prisma.article.findUnique({ where: { slug: input.slug }, select: { id: true } });
      if (taken) throw conflict('این اسلاگ قبلاً استفاده شده است');
    }

    const article = await prisma.article.update({
      where: { id },
      data: stripUndefined({
        slug: input.slug,
        title: input.title,
        excerpt: input.excerpt,
        content: input.content,
        category: input.category,
        coverImage: input.coverImage,
        tags: input.tags,
        author: input.author,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        relatedProductIds: input.relatedProductIds,
        ...(input.faq !== undefined ? { faq: input.faq === null ? Prisma.JsonNull : toJson(input.faq) } : {}),
        isAutoGenerated: input.isAutoGenerated,
        publishedAt: input.publishedAt,
        isActive: input.isActive,
      }),
    });
    if (input.slug && input.slug !== existing.slug) {
      await recordSlugChangeRedirect('article', existing.slug, article.slug);
    }
    invalidateArticleCache();
    if (config.isProduction) {
      const aPath = `/blog/${article.slug}`;
      void revalidateStorefront({
        tags: ['articles', `article:${article.slug}`],
        paths: [aPath, '/blog', '/', '/sitemap.xml'],
      });
      if (article.isActive) void submitUrlsToIndexNow([aPath]);
    }
    return apiResponse.success(reply, article);
  });

  fastify.delete('/articles/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const article = await prisma.article.update({ where: { id }, data: { isActive: false } });
    invalidateArticleCache();
    return apiResponse.success(reply, article);
  });

  // ------------------------------------------------------------------
  // Orders
  // ------------------------------------------------------------------
  fastify.get('/orders', async (request, reply) => {
    const q = parse(adminOrderQuerySchema, request.query);
    const where: Prisma.OrderWhereInput = {};
    if (q.status) where.status = q.status;
    if (q.search) {
      where.OR = [
        { id: { contains: q.search } },
        { trackingCode: { contains: q.search, mode: 'insensitive' } },
        { shipmentCode: { contains: q.search, mode: 'insensitive' } },
        { user: { phoneNumber: { contains: q.search } } },
        { user: { name: { contains: q.search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { ...orderInclude, user: { select: userSummarySelect } },
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      prisma.order.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.get('/orders/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const order = await prisma.order.findUnique({
      where: { id },
      include: { ...orderInclude, user: { select: userSummarySelect } },
    });
    if (!order) throw notFound('سفارش یافت نشد');
    return apiResponse.success(reply, order);
  });

  fastify.put('/orders/:id/status', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(updateOrderStatusSchema, request.body);

    const { order, prevStatus, userPhone } = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id }, include: { items: true, user: true } });
      if (!existing) throw notFound('سفارش یافت نشد');

      const codDelivered = existing.paymentMethod === 'cod' && input.status === 'delivered';
      // Optimistic status guard prevents concurrent cancels from double-restoring stock.
      const transitioned = await tx.order.updateMany({
        where: { id, status: existing.status },
        data: {
          status: input.status,
          ...(input.shipmentCode !== undefined ? { shipmentCode: input.shipmentCode || null } : {}),
          ...(codDelivered ? { paymentStatus: 'paid' } : {}),
        },
      });
      if (transitioned.count !== 1) {
        throw conflict('وضعیت این سفارش هم‌زمان تغییر کرده است؛ لطفاً صفحه را تازه‌سازی کنید');
      }

      // cancelling a live order puts the stock and coupon redemption back (sorted by productId to prevent deadlocks)
      if (input.status === 'cancelled' && existing.status !== 'cancelled') {
        const qtyByProduct = new Map<string, number>();
        for (const item of existing.items) {
          qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
        }
        const wasCountedInSales = existing.paymentStatus === 'paid' || existing.paymentMethod === 'cod';
        for (const productId of [...qtyByProduct.keys()].sort()) {
          const qty = qtyByProduct.get(productId)!;
          await tx.product.update({
            where: { id: productId },
            data: { stock: { increment: qty } },
          });
          if (wasCountedInSales) {
            await tx.product.updateMany({
              where: { id: productId, salesCount: { gte: qty } },
              data: { salesCount: { decrement: qty } },
            });
          }
        }
        if (existing.couponCode) {
          await tx.coupon.updateMany({
            where: { code: existing.couponCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
      }
      // re-activating a cancelled order reserves stock (and coupon usage) again (sorted by productId)
      if (input.status !== 'cancelled' && existing.status === 'cancelled') {
        const qtyByProduct = new Map<string, number>();
        for (const item of existing.items) {
          qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
        }
        for (const productId of [...qtyByProduct.keys()].sort()) {
          const qty = qtyByProduct.get(productId)!;
          const res = await tx.product.updateMany({
            where: { id: productId, stock: { gte: qty } },
            data: { stock: { decrement: qty } },
          });
          if (res.count !== 1) throw conflict('موجودی برخی محصولات برای فعال‌سازی مجدد سفارش کافی نیست');
        }
        if (existing.couponCode) {
          await tx.coupon.updateMany({
            where: { code: existing.couponCode },
            data: { usedCount: { increment: 1 } },
          });
        }
      }

      const fresh = await tx.order.findUniqueOrThrow({
        where: { id },
        include: { ...orderInclude, user: { select: userSummarySelect } },
      });
      return { order: fresh, prevStatus: existing.status, userPhone: existing.user.phoneNumber };
    });

    if ((input.status === 'cancelled') !== (prevStatus === 'cancelled')) {
      invalidateCatalogCache();
    }
    if (prevStatus !== input.status) {
      void sendStatusUpdate(userPhone, 'order', input.status);
    }
    return apiResponse.success(reply, order);
  });

  // ------------------------------------------------------------------
  // Users
  // ------------------------------------------------------------------
  fastify.get('/users', async (request, reply) => {
    const q = parse(adminUserQuerySchema, request.query);
    const where: Prisma.UserWhereInput = {};
    if (q.search) {
      where.OR = [
        { phoneNumber: { contains: q.search } },
        { name: { contains: q.search, mode: 'insensitive' } },
        { email: { contains: q.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        select: {
          ...userSummarySelect,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { orders: true, reviews: true, addresses: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.get('/users/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...userSummarySelect,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { orders: true, reviews: true, addresses: true } },
        orders: { take: 10, orderBy: { createdAt: 'desc' }, include: orderInclude },
        addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
      },
    });
    if (!user) throw notFound('کاربر یافت نشد');
    return apiResponse.success(reply, user);
  });

  fastify.put('/users/:id/status', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const body = parse(
      z.object({
        isActive: z.boolean().optional(),
        role: z.enum(['admin', 'customer']).optional(),
      }),
      request.body
    );
    if (id === request.user.id && body.isActive === false) {
      throw badRequest('نمی‌توانید حساب مدیر فعلی خود را غیرفعال کنید');
    }
    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
        tokenVersion: { increment: 1 },
      },
      select: { ...userSummarySelect, role: true, isActive: true, updatedAt: true },
    });
    invalidateAuthUserCache(id);
    return apiResponse.success(reply, updated);
  });

  fastify.post('/cache/flush', async (_request, reply) => {
    invalidateCatalogCache();
    invalidateArticleCache();
    return apiResponse.success(reply, { flushed: true, timestamp: new Date().toISOString() });
  });

  fastify.post('/stock-alerts/notify/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const result = await notifyRestockedProducts([id]);
    return apiResponse.success(reply, result);
  });

  // ------------------------------------------------------------------
  // Contact messages
  // ------------------------------------------------------------------
  fastify.get('/messages', async (request, reply) => {
    const q = parse(adminMessageQuerySchema, request.query);
    const where: Prisma.ContactMessageWhereInput = {};
    if (q.unread !== undefined) where.isRead = !q.unread;

    const [items, total] = await Promise.all([
      prisma.contactMessage.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      prisma.contactMessage.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.put('/messages/:id/read', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const message = await prisma.contactMessage.update({ where: { id }, data: { isRead: true } });
    return apiResponse.success(reply, message);
  });

  // ------------------------------------------------------------------
  // Reviews
  // ------------------------------------------------------------------
  const adminReviewInclude = {
    product: { select: { id: true, name: true } },
    user: { select: userSummarySelect },
  } satisfies Prisma.ReviewInclude;

  fastify.get('/reviews', async (request, reply) => {
    const q = parse(adminReviewQuerySchema, request.query);
    const where: Prisma.ReviewWhereInput = { productId: { not: null } };
    if (q.approved !== undefined) where.isApproved = q.approved;

    const [items, total] = await Promise.all([
      prisma.review.findMany({
        where,
        include: adminReviewInclude,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      prisma.review.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.put('/reviews/:id/approve', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const review = await prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({ where: { id }, data: { isApproved: true }, include: adminReviewInclude });
      await recomputeRating(tx, updated);
      return updated;
    });
    invalidateCatalogCache();
    return apiResponse.success(reply, review);
  });

  fastify.delete('/reviews/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const review = await prisma.$transaction(async (tx) => {
      const deleted = await tx.review.delete({ where: { id } });
      await recomputeRating(tx, deleted);
      return deleted;
    });
    invalidateCatalogCache();
    return apiResponse.success(reply, review);
  });

  // ------------------------------------------------------------------
  // Coupons
  // ------------------------------------------------------------------

  /** `expiresAt` arrives as yyyy-MM-dd or an ISO string; store end-of-day UTC for a bare date. */
  const expiryDate = (value: string | undefined): Date | null | undefined => {
    if (value === undefined) return undefined;
    if (!value) return null;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) throw badRequest('تاریخ انقضا معتبر نیست');
    return parsed;
  };

  fastify.get('/coupons', async (_request, reply) => {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
    return apiResponse.success(reply, coupons);
  });

  fastify.post('/coupons', async (request, reply) => {
    const input = parse(couponSchema, request.body);
    const existing = await prisma.coupon.findUnique({ where: { code: input.code }, select: { id: true } });
    if (existing) throw conflict('کد تخفیف با این عنوان از قبل وجود دارد');

    const coupon = await prisma.coupon.create({
      data: {
        code: input.code,
        type: input.type,
        value: input.value,
        description: input.description,
        minTotal: input.minTotal ?? null,
        maxDiscount: input.maxDiscount ?? null,
        expiresAt: expiryDate(input.expiresAt) ?? null,
        isActive: input.isActive,
        usageLimit: input.usageLimit ?? null,
      },
    });
    return apiResponse.success(reply, coupon, 201);
  });

  fastify.put('/coupons/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const input = parse(couponUpdateSchema, request.body);

    if (input.code) {
      const clash = await prisma.coupon.findUnique({ where: { code: input.code }, select: { id: true } });
      if (clash && clash.id !== id) throw conflict('کد تخفیف با این عنوان از قبل وجود دارد');
    }

    // The schema can only cap a percentage when the edit carries both fields.
    // Switching a 500,000-toman fixed coupon to `percent` sends just the type,
    // so the cap is re-checked against what the row will actually hold.
    const current = await prisma.coupon.findUnique({ where: { id }, select: { type: true, value: true } });
    if (!current) throw notFound('کد تخفیف پیدا نشد');
    const merged = { type: input.type ?? current.type, value: input.value ?? current.value };
    if (merged.type === 'percent' && merged.value > 100) {
      throw badRequest('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد');
    }

    const coupon = await prisma.coupon.update({
      where: { id },
      data: stripUndefined({
        code: input.code,
        type: input.type,
        value: input.value,
        description: input.description,
        minTotal: input.minTotal,
        maxDiscount: input.maxDiscount,
        expiresAt: expiryDate(input.expiresAt),
        isActive: input.isActive,
        usageLimit: input.usageLimit,
      }),
    });
    return apiResponse.success(reply, coupon);
  });

  fastify.delete('/coupons/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    // Orders keep the code they were placed with, so deleting one is safe.
    const deleted = await prisma.coupon.delete({ where: { id }, select: { id: true } });
    return apiResponse.success(reply, deleted);
  });

  // ------------------------------------------------------------------
  // Site settings
  // ------------------------------------------------------------------

  fastify.get('/settings', async (_request, reply) => {
    return apiResponse.success(reply, await getSettings());
  });

  fastify.put('/settings', async (request, reply) => {
    const input = parse(siteSettingsSchema, request.body);
    return apiResponse.success(reply, await saveSettings(input));
  });

  // ------------------------------------------------------------------
  // Sepidar Accounting Sync (daily cron status & manual trigger)
  // ------------------------------------------------------------------
  fastify.get('/accounting/status', async (_request, reply) => {
    const [runs, draftsNeedingImages] = await Promise.all([
      prisma.seoAutomationRun.findMany({
        where: { jobType: 'sepidar_sync' },
        orderBy: { startedAt: 'desc' },
        take: 15,
      }),
      prisma.product.count({
        where: {
          isActive: false,
          stock: { gt: 0 },
          images: { equals: [] },
        },
      }),
    ]);
    return apiResponse.success(reply, {
      schedule: getSepidarScheduleInfo(),
      draftsNeedingImages,
      lastSuccessAt: runs.find((r) => r.status === 'completed')?.completedAt ?? null,
      runs,
    });
  });

  fastify.post('/accounting/sync', async (request, reply) => {
    const body = parse(
      z
        .object({
          dryRun: z.boolean().optional(),
          force: z.boolean().optional(),
        })
        .default({}),
      request.body ?? {}
    );
    const summary = await runSepidarSync({
      trigger: 'manual',
      dryRun: body.dryRun,
      force: body.force,
    });
    if (summary === null) {
      throw conflict('همگام‌سازی سپیدار در حال حاضر در حال اجرا است');
    }
    return apiResponse.success(reply, summary);
  });

  // ------------------------------------------------------------------
  // Basalam Marketplace Sync (Sepidar Type 1 pricing + Beauty/Speaker/High-price)
  // ------------------------------------------------------------------
  fastify.get('/basalam/status', async (_request, reply) => {
    const schedule = getBasalamScheduleInfo();
    const [runs, vendor] = await Promise.all([
      prisma.seoAutomationRun.findMany({
        where: { jobType: 'basalam_sync' },
        orderBy: { startedAt: 'desc' },
        take: 15,
      }),
      schedule.configured
        ? new BasalamClient().getVendorProfile().catch(() => null)
        : Promise.resolve(null),
    ]);
    return apiResponse.success(reply, {
      schedule,
      vendor,
      lastSuccessAt: runs.find((r) => r.status === 'completed')?.completedAt ?? null,
      runs,
    });
  });

  fastify.post('/basalam/sync', async (request, reply) => {
    const body = parse(
      z
        .object({
          dryRun: z.boolean().optional(),
          priceListId: z.number().int().min(1).max(100).optional(),
          markupPercent: z.number().min(-50).max(200).optional(),
          source: z.enum(['sepidar_type1', 'auto', 'db']).optional(),
          createMissing: z.boolean().optional(),
          scope: z.enum(['beauty_speaker_high', 'all_instock', 'instock_and_priority', 'all_priced']).optional(),
          maxCreate: z.number().int().min(1).max(150).optional(),
        })
        .default({}),
      request.body ?? {}
    );
    const summary = await runBasalamSync({
      trigger: 'manual',
      dryRun: body.dryRun,
      priceListId: body.priceListId,
      markupPercent: body.markupPercent,
      source: body.source,
      createMissing: body.createMissing,
      scope: body.scope,
      maxCreate: body.maxCreate,
    });
    if (summary === null) {
      throw conflict('همگام‌سازی باسلام در حال حاضر در حال اجرا است');
    }
    return apiResponse.success(reply, summary);
  });

  // ------------------------------------------------------------------
  // SEO & Automation
  // ------------------------------------------------------------------
  await fastify.register(adminSeoRoutes, { prefix: '/seo' });
};
