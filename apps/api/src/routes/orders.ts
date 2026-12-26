import { FastifyPluginAsync } from 'fastify';
import { Prisma, OrderStatus } from '@prisma/client';
import { applyCoupon, computeOrderTotals, effectivePrice, trackingCodeFromId } from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import { config as appConfig } from '../config';
import { activeCoupons } from '../lib/coupons';
import {
  createOrderSchema,
  idParamSchema,
  listStatusQuerySchema,
  shippingAddressSchema,
  validateCouponSchema,
} from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors';
import { orderInclude } from '../lib/catalog';
import { invalidateCatalogCache } from '../lib/catalog-cache';
import { sendOrderConfirmation } from '../services/sms.service';

const ORDER_STATUSES = Object.values(OrderStatus) as string[];
const COD_MAX_SUBTOTAL = 10_000_000;

interface ResolvedSelection {
  warrantyDelta: number;
  selection: Prisma.InputJsonValue | typeof Prisma.JsonNull;
}

function isJsonObject(value: Prisma.JsonValue): value is Prisma.JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Derives warranty surcharge AND canonical display labels strictly from persisted
 * catalog JSON so client requests cannot spoof prices, warranty titles, or colors.
 */
function resolveOrderItemSelection(
  product: { warranties: Prisma.JsonValue; colors: Prisma.JsonValue },
  requested?: { colorName?: string; warrantyId?: string; warrantyTitle?: string }
): ResolvedSelection {
  const clean: Record<string, string> = {};
  let delta = 0;

  if (requested?.warrantyId && Array.isArray(product.warranties)) {
    const opt = product.warranties.find(
      (item): item is Prisma.JsonObject => isJsonObject(item) && item.id === requested.warrantyId
    );
    if (opt) {
      if (typeof opt.priceDelta === 'number' && Number.isFinite(opt.priceDelta) && opt.priceDelta >= 0) {
        delta = opt.priceDelta;
      }
      clean.warrantyId = String(opt.id);
      if (typeof opt.title === 'string' && opt.title.trim()) {
        clean.warrantyTitle = opt.title.trim();
      }
    }
  }

  if (requested?.colorName && Array.isArray(product.colors)) {
    const color = product.colors.find(
      (item): item is Prisma.JsonObject =>
        isJsonObject(item) &&
        typeof item.name === 'string' &&
        item.name.trim() === requested.colorName?.trim()
    );
    if (color && typeof color.name === 'string') {
      clean.colorName = color.name.trim();
    }
  }

  return {
    warrantyDelta: delta,
    selection: Object.keys(clean).length > 0 ? (clean as Prisma.InputJsonObject) : Prisma.JsonNull,
  };
}

export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /orders/validate-coupon (public, rate-limited against enumeration)
  fastify.post(
    '/validate-coupon',
    { config: { rateLimit: appConfig.rateLimit.coupon } },
    async (request, reply) => {
      const { code, subtotal } = parse(validateCouponSchema, request.body);
      return apiResponse.success(reply, applyCoupon(code, subtotal, await activeCoupons()));
    }
  );

  // POST /orders
  fastify.post('/', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = parse(createOrderSchema, request.body);

    // merge duplicate lines
    const quantities = new Map<string, number>();
    for (const item of input.items) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }
    const productIds = Array.from(quantities.keys());

    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true, price: { gt: 0 } },
    });
    if (products.length !== productIds.length) {
      const found = new Set(products.map((p) => p.id));
      throw badRequest('برخی از محصولات یافت نشد یا قابل سفارش نیست', {
        missing: productIds.filter((id) => !found.has(id)),
      });
    }

    const shortage = products.find((p) => p.stock < (quantities.get(p.id) ?? 0));
    if (shortage) throw conflict(`موجودی «${shortage.name}» کافی نیست`);

    const resolvedItems = input.items.map((item) => {
      const product = products.find((candidate) => candidate.id === item.productId)!;
      const resolved = resolveOrderItemSelection(product, item.selection);
      const unitPrice = effectivePrice({
        price: product.price + resolved.warrantyDelta,
        discountPrice: product.discountPrice ? product.discountPrice + resolved.warrantyDelta : undefined,
      });
      return { product, item, resolved, unitPrice };
    });

    const lines = resolvedItems.map(({ product, item, resolved }) => ({
      product: {
        price: product.price + resolved.warrantyDelta,
        discountPrice: product.discountPrice ? product.discountPrice + resolved.warrantyDelta : undefined,
      },
      quantity: item.quantity,
    }));
    const totals = computeOrderTotals(lines, input.couponCode, await activeCoupons());
    if (input.couponCode && !totals.coupon.valid) {
      throw badRequest(totals.coupon.message || 'کد تخفیف نامعتبر است');
    }
    if (input.paymentMethod === 'cod' && totals.subtotal > COD_MAX_SUBTOTAL) {
      throw badRequest('پرداخت در محل فقط برای سفارش‌های تا ۱۰ میلیون تومان امکان‌پذیر است');
    }

    const orderItems = resolvedItems.map(({ product, item, resolved, unitPrice }) => ({
      productId: product.id,
      quantity: item.quantity,
      price: unitPrice,
      selection: resolved.selection,
    }));

    const { isDefault: _ignored, ...shippingAddress } = input.shippingAddress;

    const order = await prisma.$transaction(async (tx) => {
      if (totals.coupon.valid && totals.coupon.code) {
        const now = new Date();
        // Claim the redemption under the same conditions the coupon was
        // validated against (active, not expired, under usageLimit).
        const claimed = await tx.coupon.updateMany({
          where: {
            code: totals.coupon.code,
            isActive: true,
            AND: [
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              { OR: [{ usageLimit: null }, { usedCount: { lt: prisma.coupon.fields.usageLimit } }] },
            ],
          },
          data: { usedCount: { increment: 1 } },
        });
        if (claimed.count !== 1) throw conflict('ظرفیت یا اعتبار این کد تخفیف به پایان رسیده است');
      }

      for (const item of orderItems) {
        const res = await tx.product.updateMany({
          where: { id: item.productId, isActive: true, stock: { gte: item.quantity } },
          data: {
            stock: { decrement: item.quantity },
            ...(input.paymentMethod === 'cod' ? { salesCount: { increment: item.quantity } } : {}),
          },
        });
        if (res.count !== 1) throw conflict('موجودی برخی محصولات کافی نیست');
      }

      const created = await tx.order.create({
        data: {
          userId: request.user.id,
          subtotal: totals.subtotal,
          discount: totals.couponDiscount,
          shippingCost: totals.shipping,
          totalPrice: totals.total,
          shippingAddress: shippingAddress as Prisma.InputJsonObject,
          status: input.paymentMethod === 'cod' ? 'processing' : 'pending',
          paymentStatus: 'pending',
          paymentMethod: input.paymentMethod,
          couponCode: totals.coupon.valid ? totals.coupon.code : null,
          notes: input.notes,
          items: { create: orderItems },
        },
        select: { id: true },
      });

      // `trackingCode` is unique; salt and retry on the (very unlikely) collision.
      for (let attempt = 0; attempt < 5; attempt++) {
        const salt = attempt === 0 ? '' : Math.random().toString(36).slice(2, 8);
        try {
          return await tx.order.update({
            where: { id: created.id },
            data: { trackingCode: trackingCodeFromId('OR', created.id + salt) },
            include: orderInclude,
          });
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue;
          throw error;
        }
      }
      return tx.order.findUniqueOrThrow({ where: { id: created.id }, include: orderInclude });
    });

    invalidateCatalogCache();
    void sendOrderConfirmation(request.user.phoneNumber, order.trackingCode ?? order.id, order.totalPrice);

    return apiResponse.success(reply, order, 201);
  });

  // GET /orders/my-orders
  fastify.get('/my-orders', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const q = parse(listStatusQuerySchema, request.query);
    if (q.status && !ORDER_STATUSES.includes(q.status)) throw badRequest('وضعیت نامعتبر است');

    const where: Prisma.OrderWhereInput = { userId: request.user.id };
    if (q.status) where.status = q.status as OrderStatus;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return apiResponse.paginated(reply, orders, total, q.page, q.limit);
  });

  // GET /orders/:id
  fastify.get('/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) throw notFound('سفارش یافت نشد');
    if (order.userId !== request.user.id && request.user.role !== 'admin') {
      throw forbidden('شما به این سفارش دسترسی ندارید');
    }
    return apiResponse.success(reply, order);
  });

  // DELETE /orders/:id — cancel (pending only), restores stock
  fastify.delete('/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw notFound('سفارش یافت نشد');
    if (order.userId !== request.user.id && request.user.role !== 'admin') {
      throw forbidden('شما به این سفارش دسترسی ندارید');
    }
    if (order.status !== 'pending') throw conflict('فقط سفارش‌های در انتظار پرداخت قابل لغو هستند');

    const updated = await prisma.$transaction(async (tx) => {
      const transitioned = await tx.order.updateMany({
        where: { id, status: 'pending' },
        data: { status: 'cancelled' },
      });
      if (transitioned.count !== 1) throw conflict('فقط سفارش‌های در انتظار پرداخت قابل لغو هستند');

      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
      if (order.couponCode) {
        await tx.coupon.updateMany({
          where: { code: order.couponCode, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
      return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
    });

    invalidateCatalogCache();
    return apiResponse.success(reply, updated);
  });

  // PUT /orders/:id/address — only while pending
  fastify.put('/:id/address', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const { isDefault: _ignored, ...address } = parse(shippingAddressSchema, request.body);

    const order = await prisma.order.findUnique({ where: { id }, select: { userId: true, status: true } });
    if (!order) throw notFound('سفارش یافت نشد');
    if (order.userId !== request.user.id && request.user.role !== 'admin') {
      throw forbidden('شما به این سفارش دسترسی ندارید');
    }
    if (order.status !== 'pending' && order.status !== 'processing') {
      throw conflict('آدرس سفارش ارسال‌شده قابل تغییر نیست');
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { shippingAddress: address as Prisma.InputJsonObject },
      include: orderInclude,
    });
    invalidateCatalogCache();
    return apiResponse.success(reply, updated);
  });
};
