import { randomBytes } from 'node:crypto';
import { FastifyPluginAsync } from 'fastify';
import { Prisma, OrderStatus } from '@prisma/client';
import { applyCoupon, computeOrderTotals, effectivePrice, isTehranAddress } from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import { config as appConfig } from '../config';
import { findActiveCouponByCode } from '../lib/coupons';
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
const MAX_PENDING_UNPAID_ORDERS_PER_USER = 3;

function generateTrackingCode(): string {
  return `OR-${randomBytes(5).toString('hex').toUpperCase().slice(0, 8)}`;
}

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
  // POST /orders/validate-coupon (public, rate-limited against enumeration, O(1) lookup)
  fastify.post(
    '/validate-coupon',
    { config: { rateLimit: appConfig.rateLimit.coupon } },
    async (request, reply) => {
      const { code, subtotal } = parse(validateCouponSchema, request.body);
      return apiResponse.success(reply, applyCoupon(code, subtotal, await findActiveCouponByCode(code)));
    }
  );

  // POST /orders (dedicated rate-limit + pending-order cap against inventory exhaustion DoS)
  fastify.post(
    '/',
    {
      preHandler: [fastify.authenticate],
      config: { rateLimit: { max: 12, timeWindow: '15 minutes' } },
    },
    async (request, reply) => {
      const input = parse(createOrderSchema, request.body);

      if (input.paymentMethod === 'zarinpal' && request.user.role !== 'admin') {
        const activePending = await prisma.order.count({
          where: {
            userId: request.user.id,
            status: 'pending',
            paymentMethod: 'zarinpal',
            paymentStatus: { not: 'paid' },
          },
        });
        if (activePending >= MAX_PENDING_UNPAID_ORDERS_PER_USER) {
          throw conflict(
            'شما ۳ سفارش در انتظار پرداخت دارید. لطفاً ابتدا یکی از سفارش‌های قبلی را پرداخت یا لغو کنید'
          );
        }
      }

      // Merge duplicate lines per productId and sort ascending for deadlock-free locking
      const quantities = new Map<string, number>();
      for (const item of input.items) {
        quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
      }
      const productIds = Array.from(quantities.keys()).sort();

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
      const shippingMethod = input.shippingMethod ?? 'pishtaz';
      if (
        (shippingMethod === 'tehran_express' || shippingMethod === 'tehran_courier_cod') &&
        !isTehranAddress(input.shippingAddress)
      ) {
        throw badRequest('این روش ارسال فقط برای شهر و استان تهران فعال است');
      }

      const matchedCoupons = input.couponCode ? await findActiveCouponByCode(input.couponCode) : [];
      const totals = computeOrderTotals(lines, input.couponCode, matchedCoupons, shippingMethod);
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

      const { isDefault: _ignored, ...rawShippingAddress } = input.shippingAddress;
      const shippingAddress = { ...rawShippingAddress, shippingMethod };

      // Retry the ENTIRE transaction cleanly on trackingCode P2002 collision (never catch P2002 inside tx)
      let order: Prisma.OrderGetPayload<{ include: typeof orderInclude }> | null = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const trackingCode = generateTrackingCode();
        try {
          order = await prisma.$transaction(
            async (tx) => {
              if (totals.coupon.valid && totals.coupon.code) {
                const now = new Date();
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

              // Aggregated & sorted ascending by productId prevents row-lock deadlocks (40P01)
              for (const productId of productIds) {
                const qty = quantities.get(productId)!;
                const res = await tx.product.updateMany({
                  where: { id: productId, isActive: true, stock: { gte: qty } },
                  data: {
                    stock: { decrement: qty },
                    ...(input.paymentMethod === 'cod' ? { salesCount: { increment: qty } } : {}),
                  },
                });
                if (res.count !== 1) throw conflict('موجودی برخی محصولات کافی نیست');
              }

              return tx.order.create({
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
                  trackingCode,
                  notes: input.notes,
                  items: { create: orderItems },
                },
                include: orderInclude,
              });
            },
            { maxWait: 5_000, timeout: 10_000 }
          );
          break;
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002' &&
            attempt < 4
          ) {
            continue;
          }
          throw error;
        }
      }

      if (!order) throw conflict('امکان ثبت سفارش در حال حاضر وجود ندارد؛ لطفاً مجدداً تلاش کنید');

      invalidateCatalogCache();
      void sendOrderConfirmation(request.user.phoneNumber, order.trackingCode ?? order.id, order.totalPrice);

      return apiResponse.success(reply, order, 201);
    }
  );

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

  // DELETE /orders/:id — cancel (pending & unpaid only), restores stock in sorted order
  fastify.delete('/:id', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!order) throw notFound('سفارش یافت نشد');
    if (order.userId !== request.user.id && request.user.role !== 'admin') {
      throw forbidden('شما به این سفارش دسترسی ندارید');
    }
    if (order.status !== 'pending' || order.paymentStatus === 'paid') {
      throw conflict('فقط سفارش‌های در انتظار پرداخت قابل لغو هستند');
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        const transitioned = await tx.order.updateMany({
          where: { id, status: 'pending', paymentStatus: { not: 'paid' } },
          data: { status: 'cancelled' },
        });
        if (transitioned.count !== 1) throw conflict('فقط سفارش‌های در انتظار پرداخت قابل لغو هستند');

        const qtyByProduct = new Map<string, number>();
        for (const item of order.items) {
          qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
        }
        for (const productId of [...qtyByProduct.keys()].sort()) {
          await tx.product.update({
            where: { id: productId },
            data: { stock: { increment: qtyByProduct.get(productId)! } },
          });
        }
        if (order.couponCode) {
          await tx.coupon.updateMany({
            where: { code: order.couponCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
        return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
      },
      { maxWait: 5_000, timeout: 10_000 }
    );

    invalidateCatalogCache();
    return apiResponse.success(reply, updated);
  });

  // PUT /orders/:id/address — only while pending/processing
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
