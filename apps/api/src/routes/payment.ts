import { FastifyPluginAsync } from 'fastify';
import type { PaymentRequestResult, PaymentVerifyResult } from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import { config as appConfig, hasPaymentCredentials } from '../config';
import * as zarinpal from '../services/zarinpal.service';
import * as zibal from '../services/zibal.service';
import { sendPaymentConfirmation } from '../services/sms.service';
import { idParamSchema, paymentRequestSchema, paymentVerifySchema } from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { forbidden, notFound, paymentError } from '../lib/errors';

const DEMO_PREFIX = 'DEMO-';

interface StartPaymentInput {
  txId: string;
  amount: number;
  callbackUrl?: string;
  description: string;
  mobile: string;
  email?: string | null;
}

function resolveCallbackUrl(requested?: string): string {
  if (!requested) return appConfig.paymentCallbackUrl;
  if (requested.startsWith('/') && !requested.startsWith('//')) {
    return `${appConfig.webUrl}${requested}`;
  }
  try {
    const parsed = new URL(requested);
    const allowedOrigin = new URL(appConfig.webUrl).origin;
    if (parsed.origin === allowedOrigin) return parsed.toString();
  } catch {
    // fall through to default
  }
  return appConfig.paymentCallbackUrl;
}

/**
 * Obtain an authority/trackId from the configured payment gateway (Zibal or Zarinpal)
 * for an already-reserved pending `PaymentTransaction`.
 */
async function startPayment(input: StartPaymentInput): Promise<PaymentRequestResult> {
  const amount = Math.round(input.amount);
  const callbackUrl = resolveCallbackUrl(input.callbackUrl);

  if (appConfig.payment.provider === 'zibal') {
    const result = await zibal.requestPayment({
      amount,
      callbackUrl,
      description: input.description,
      mobile: input.mobile,
    });

    if (!result.ok) {
      await prisma.paymentTransaction.updateMany({
        where: { id: input.txId, status: 'pending' },
        data: { status: 'failed', errorCode: String(result.code), errorMessage: result.message },
      });
      throw paymentError(result.message, 502, { gatewayCode: result.code });
    }

    await prisma.paymentTransaction.updateMany({
      where: { id: input.txId, status: 'pending' },
      data: { authority: result.trackId },
    });

    return { authority: result.trackId, paymentUrl: result.paymentUrl, amount };
  }

  const result = await zarinpal.requestPayment({
    amount,
    callbackUrl,
    description: input.description,
    mobile: input.mobile,
    email: input.email,
  });

  if (!result.ok) {
    await prisma.paymentTransaction.updateMany({
      where: { id: input.txId, status: 'pending' },
      data: { status: 'failed', errorCode: String(result.code), errorMessage: result.message },
    });
    throw paymentError(result.message, 502, { gatewayCode: result.code });
  }

  await prisma.paymentTransaction.updateMany({
    where: { id: input.txId, status: 'pending' },
    data: { authority: result.authority },
  });

  return { authority: result.authority, paymentUrl: result.paymentUrl, amount };
}

const txInclude = {
  order: {
    include: {
      user: { select: { phoneNumber: true } },
      items: { select: { productId: true, quantity: true } },
    },
  },
} as const;

export const paymentRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /payment/request — serialized per order via row lock to prevent parallel gateway sessions
  fastify.post(
    '/request',
    {
      preHandler: [fastify.authenticate],
      config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    },
    async (request, reply) => {
      const { orderId, callbackUrl } = parse(paymentRequestSchema, request.body);
      if (!hasPaymentCredentials()) {
        throw paymentError('درگاه پرداخت آنلاین پیکربندی نشده است', 503);
      }

      const prep = await prisma.$transaction(
        async (tx) => {
          // Lock the Order row so concurrent payment/request calls cannot create two active sessions
          await tx.$executeRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;

          const order = await tx.order.findUnique({ where: { id: orderId }, include: { user: true } });
          if (!order) throw notFound('سفارش یافت نشد');
          if (order.userId !== request.user.id && request.user.role !== 'admin') {
            throw forbidden('شما به این سفارش دسترسی ندارید');
          }
          if (order.paymentStatus === 'paid') throw paymentError('این سفارش قبلاً پرداخت شده است', 400);
          if (order.status === 'cancelled') throw paymentError('سفارش لغو شده قابل پرداخت نیست', 400);
          if (order.paymentMethod === 'cod') {
            throw paymentError('روش پرداخت این سفارش «پرداخت در محل» است', 400);
          }

          const inFlight = await tx.paymentTransaction.findFirst({
            where: { orderId: order.id, status: 'verifying' },
            select: { id: true },
          });
          if (inFlight) {
            throw paymentError('تراکنش قبلی در حال تأیید است. لطفاً چند لحظه صبر کنید', 409);
          }

          await tx.paymentTransaction.updateMany({
            where: { orderId: order.id, status: 'pending' },
            data: { status: 'failed', errorCode: 'SUPERSEDED', errorMessage: 'تراکنش جدید ایجاد شد' },
          });

          const paymentTx = await tx.paymentTransaction.create({
            data: {
              orderId: order.id,
              amount: Math.round(order.totalPrice),
              status: 'pending',
              gateway: appConfig.payment.provider,
            },
            select: { id: true },
          });

          return {
            txId: paymentTx.id,
            amount: order.totalPrice,
            description: `پرداخت سفارش ${order.trackingCode ?? order.id} — تکنو خان`,
            mobile: order.user.phoneNumber,
            email: order.user.email,
          };
        },
        { maxWait: 5_000, timeout: 10_000 }
      );

      const result = await startPayment({ ...prep, callbackUrl });
      return apiResponse.success(reply, result);
    }
  );

  // POST /payment/verify — gateway callback (looked up by authority; atomic claim prevents races)
  fastify.post(
    '/verify',
    { config: { rateLimit: appConfig.rateLimit.paymentVerify } },
    async (request, reply) => {
      const { authority: authorityParam, trackId, status } = parse(paymentVerifySchema, request.body);
      const authority = authorityParam ?? trackId ?? '';

      const tx = await prisma.paymentTransaction.findUnique({ where: { authority }, include: txInclude });
      if (!tx) throw notFound('تراکنش یافت نشد');

      const base: PaymentVerifyResult = {
        success: false,
        amount: tx.amount,
        orderId: tx.orderId ?? undefined,
      };

      if (tx.status === 'success') {
        return apiResponse.success(reply, {
          ...base,
          success: true,
          refId: tx.refId ?? undefined,
          cardNumber: tx.cardNumber ?? undefined,
          message: 'این تراکنش قبلاً تأیید شده است',
        });
      }

      if (tx.status === 'verifying') {
        return apiResponse.success(reply, {
          ...base,
          message: 'در حال بررسی و تأیید تراکنش هستیم؛ لطفاً چند ثانیه صبر کنید و صفحه را تازه‌سازی کنید',
        });
      }

      if (tx.order?.paymentStatus === 'paid') {
        await markFailed(tx.id, null, 'ALREADY_PAID', 'این سفارش قبلاً با تراکنش دیگری پرداخت شده است');
        return apiResponse.success(reply, {
          ...base,
          message: 'این سفارش قبلاً پرداخت شده است؛ در صورت کسر وجه مبلغ به‌صورت خودکار به حساب شما بازمی‌گردد',
        });
      }

      if (tx.order?.status === 'cancelled') {
        await markFailed(tx.id, tx.orderId, 'CANCELLED', 'سفارش پیش از پرداخت لغو شده بود');
        return apiResponse.success(reply, {
          ...base,
          message: 'این سفارش پیش از تکمیل پرداخت لغو شده بود و مبلغی کسر نشد',
        });
      }

      if (tx.status === 'failed' && tx.errorCode === 'SUPERSEDED') {
        return apiResponse.success(reply, {
          ...base,
          message: 'لینک پرداخت منقضی شده است؛ لطفاً با آخرین لینک پرداخت اقدام کنید',
        });
      }

      if (status === 'NOK') {
        await markFailed(tx.id, tx.orderId, 'NOK', 'پرداخت توسط کاربر لغو شد');
        return apiResponse.success(reply, { ...base, message: 'پرداخت لغو شد' });
      }

      if (authority.startsWith(DEMO_PREFIX) || tx.gateway === 'demo') {
        throw paymentError('پرداخت آزمایشی غیرفعال است', 400);
      }

      // Atomically claim the pending transaction BEFORE calling the external gateway so two
      // parallel callbacks for the same authority can never race and corrupt `success` -> `failed`.
      const claimed = await prisma.paymentTransaction.updateMany({
        where: { id: tx.id, status: 'pending' },
        data: { status: 'verifying' },
      });
      if (claimed.count !== 1) {
        const latest = await prisma.paymentTransaction.findUnique({ where: { id: tx.id } });
        if (latest?.status === 'success') {
          return apiResponse.success(reply, {
            ...base,
            success: true,
            refId: latest.refId ?? undefined,
            cardNumber: latest.cardNumber ?? undefined,
            message: 'این تراکنش قبلاً تأیید شده است',
          });
        }
        return apiResponse.success(reply, {
          ...base,
          message:
            latest?.status === 'verifying'
              ? 'در حال بررسی و تأیید تراکنش هستیم؛ لطفاً چند ثانیه دیگر وضعیت سفارش را بررسی کنید'
              : latest?.errorMessage || 'تراکنش قابل تأیید نیست',
        });
      }

      let result:
        | Awaited<ReturnType<typeof zibal.verifyPayment>>
        | Awaited<ReturnType<typeof zarinpal.verifyPayment>>;
      try {
        result =
          tx.gateway === 'zibal'
            ? await zibal.verifyPayment({ trackId: authority, amount: tx.amount })
            : await zarinpal.verifyPayment({ amount: tx.amount, authority });
      } catch (err) {
        // Release claim back to pending on transient network throw so user can retry verify
        await prisma.paymentTransaction.updateMany({
          where: { id: tx.id, status: 'verifying' },
          data: { status: 'pending' },
        });
        throw err;
      }

      if (!result.ok) {
        await markFailed(tx.id, tx.orderId, String(result.code), result.message);
        return apiResponse.success(reply, { ...base, message: result.message });
      }
      const refId = result.refId;
      const cardNumber = result.cardPan;

      const settled = await prisma.$transaction(
        async (db) => {
          const currentTx = await db.paymentTransaction.findUnique({
            where: { id: tx.id },
            select: { status: true },
          });
          if (currentTx?.status === 'success') return 'duplicate' as const;

          if (tx.orderId) {
            const orderUpdated = await db.order.updateMany({
              where: {
                id: tx.orderId,
                status: { not: 'cancelled' },
                paymentStatus: { not: 'paid' },
              },
              data: {
                paymentStatus: 'paid',
                status: 'processing',
              },
            });
            if (orderUpdated.count !== 1) {
              await db.paymentTransaction.updateMany({
                where: { id: tx.id, status: { in: ['pending', 'verifying'] } },
                data: {
                  status: 'failed',
                  refId,
                  cardNumber,
                  errorCode: 'ORDER_STATE_CONFLICT',
                  errorMessage: 'وضعیت سفارش حین پرداخت تغییر کرد (نیاز به استرداد)',
                },
              });
              return 'conflict' as const;
            }

            if (tx.order?.items?.length) {
              const qtyByProduct = new Map<string, number>();
              for (const item of tx.order.items) {
                qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
              }
              for (const productId of [...qtyByProduct.keys()].sort()) {
                await db.product.update({
                  where: { id: productId },
                  data: { salesCount: { increment: qtyByProduct.get(productId)! } },
                });
              }
            }
          }

          const updated = await db.paymentTransaction.updateMany({
            where: { id: tx.id, status: { in: ['pending', 'verifying'] } },
            data: { status: 'success', refId, cardNumber, errorCode: null, errorMessage: null },
          });
          return updated.count === 1 ? ('settled' as const) : ('duplicate' as const);
        },
        { maxWait: 5_000, timeout: 10_000 }
      );

      if (settled === 'conflict') {
        return apiResponse.success(reply, {
          ...base,
          refId,
          cardNumber,
          message: 'وضعیت سفارش حین پرداخت تغییر کرده بود. برای پیگیری استرداد با پشتیبانی تماس بگیرید',
        });
      }

      const phone = tx.order?.user.phoneNumber;
      const code = tx.order?.trackingCode ?? tx.orderId ?? '';
      if (settled === 'settled' && phone) void sendPaymentConfirmation(phone, 'order', code, refId);

      return apiResponse.success(reply, {
        ...base,
        success: true,
        refId,
        cardNumber,
        message: 'پرداخت با موفقیت انجام شد',
      });
    }
  );

  // GET /payment/status/:orderId
  fastify.get('/status/:orderId', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const { id: orderId } = parse(idParamSchema, { id: (request.params as { orderId?: string }).orderId });
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        totalPrice: true,
        trackingCode: true,
        transactions: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) throw notFound('سفارش یافت نشد');
    if (order.userId !== request.user.id && request.user.role !== 'admin') {
      throw forbidden('شما به این سفارش دسترسی ندارید');
    }
    return apiResponse.success(reply, {
      orderId: order.id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      amount: order.totalPrice,
      trackingCode: order.trackingCode,
      transactions: order.transactions,
    });
  });

  // GET /payment/history
  fastify.get('/history', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const transactions = await prisma.paymentTransaction.findMany({
      where: {
        order: { userId: request.user.id },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return apiResponse.success(reply, transactions);
  });
};

/** Guarded failure transition — NEVER overwrites an already-settled `success` transaction. */
async function markFailed(txId: string, orderId: string | null, code: string, message: string) {
  await prisma.$transaction(
    async (db) => {
      const updated = await db.paymentTransaction.updateMany({
        where: { id: txId, status: { in: ['pending', 'verifying'] } },
        data: { status: 'failed', errorCode: code, errorMessage: message },
      });
      if (updated.count === 1 && orderId) {
        await db.order.updateMany({
          where: { id: orderId, paymentStatus: 'pending' },
          data: { paymentStatus: 'failed' },
        });
      }
    },
    { maxWait: 5_000, timeout: 10_000 }
  );
}
