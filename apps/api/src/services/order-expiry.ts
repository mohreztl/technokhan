import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { invalidateCatalogCache } from '../lib/catalog-cache';
import { pruneExpiredOTPs } from './sms.service';

const DEFAULT_ORDER_TTL_MINUTES = 30;
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
const BATCH_LIMIT = 25;

let sweepTimer: ReturnType<typeof setInterval> | null = null;
let sweepRunning = false;

/**
 * Cancels abandoned unpaid online orders (`zarinpal`, `status=pending`, `paymentStatus!=paid`)
 * older than `ttlMinutes`, atomically restoring stock (sorted by productId to prevent deadlocks)
 * and coupon usage. Also prunes expired OTP rows >24h old.
 */
export async function sweepExpiredPendingOrders(ttlMinutes = DEFAULT_ORDER_TTL_MINUTES): Promise<{
  expiredOrders: number;
  prunedOtps: number;
}> {
  if (sweepRunning) return { expiredOrders: 0, prunedOtps: 0 };
  sweepRunning = true;

  let expiredOrders = 0;
  let prunedOtps = 0;

  try {
    const cutoff = new Date(Date.now() - ttlMinutes * 60 * 1000);
    const staleOrders = await prisma.order.findMany({
      where: {
        status: 'pending',
        paymentMethod: 'zarinpal',
        paymentStatus: { not: 'paid' },
        createdAt: { lt: cutoff },
      },
      select: {
        id: true,
        couponCode: true,
        items: { select: { productId: true, quantity: true } },
      },
      orderBy: { createdAt: 'asc' },
      take: BATCH_LIMIT,
    });

    for (const order of staleOrders) {
      try {
        const cancelled = await prisma.$transaction(
          async (tx) => {
            // Skip if a payment verification is actively in flight right now
            const verifying = await tx.paymentTransaction.findFirst({
              where: { orderId: order.id, status: 'verifying' },
              select: { id: true },
            });
            if (verifying) return false;

            const updated = await tx.order.updateMany({
              where: {
                id: order.id,
                status: 'pending',
                paymentStatus: { not: 'paid' },
              },
              data: { status: 'cancelled', paymentStatus: 'failed' },
            });
            if (updated.count !== 1) return false;

            await tx.paymentTransaction.updateMany({
              where: { orderId: order.id, status: 'pending' },
              data: {
                status: 'failed',
                errorCode: 'EXPIRED',
                errorMessage: 'مهلت پرداخت سفارش به پایان رسید',
              },
            });

            // Aggregate and sort by productId ascending to guarantee deadlock-free lock ordering
            const qtyByProduct = new Map<string, number>();
            for (const item of order.items) {
              qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
            }
            const sortedIds = [...qtyByProduct.keys()].sort();
            for (const productId of sortedIds) {
              await tx.product.updateMany({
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
            return true;
          },
          { maxWait: 5_000, timeout: 10_000 }
        );
        if (cancelled) expiredOrders++;
      } catch (err) {
        logger.warn({ err, orderId: order.id }, 'Failed to expire single pending order');
      }
    }

    if (expiredOrders > 0) {
      invalidateCatalogCache();
      logger.info({ expiredOrders, ttlMinutes }, 'Expired abandoned unpaid pending orders and restored stock');
    }

    prunedOtps = await pruneExpiredOTPs().catch(() => 0);
  } catch (err) {
    logger.warn({ err }, 'Pending order expiry sweep failed');
  } finally {
    sweepRunning = false;
  }

  return { expiredOrders, prunedOtps };
}

export function startOrderExpiryScheduler(): void {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    void sweepExpiredPendingOrders();
  }, SWEEP_INTERVAL_MS);
  sweepTimer.unref?.();
}

export function stopOrderExpiryScheduler(): void {
  if (sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
}
