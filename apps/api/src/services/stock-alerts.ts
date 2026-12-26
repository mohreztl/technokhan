import { config } from '../config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { sendBackInStockNotification } from './sms.service';

const BATCH_SIZE = 50;
const CONCURRENCY = 5;
const MAX_TOTAL_ALERTS = 500;

/**
 * Finds pending StockAlert subscribers for active products that are now in stock,
 * atomically claims each row before sending SMS (preventing duplicate SMS on concurrent triggers),
 * and dispatches with bounded concurrency.
 */
export async function notifyRestockedProducts(productIds: string[]): Promise<{ sent: number }> {
  const uniqueIds = [...new Set(productIds)].filter(Boolean);
  if (uniqueIds.length === 0) return { sent: 0 };

  let sent = 0;
  let processed = 0;
  const baseUrl = config.seo.siteUrl || config.webUrl;

  try {
    while (processed < MAX_TOTAL_ALERTS) {
      const alerts = await prisma.stockAlert.findMany({
        where: {
          productId: { in: uniqueIds },
          notifiedAt: null,
          product: { isActive: true, stock: { gt: 0 }, price: { gt: 0 } },
        },
        include: {
          product: { select: { id: true, slug: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: Math.min(BATCH_SIZE, MAX_TOTAL_ALERTS - processed),
      });

      if (alerts.length === 0) break;
      processed += alerts.length;

      for (let i = 0; i < alerts.length; i += CONCURRENCY) {
        const chunk = alerts.slice(i, i + CONCURRENCY);
        await Promise.all(
          chunk.map(async (alert) => {
            // Atomically claim before sending so concurrent triggers cannot double-SMS
            const claimed = await prisma.stockAlert.updateMany({
              where: { id: alert.id, notifiedAt: null },
              data: { notifiedAt: new Date() },
            });
            if (claimed.count !== 1) return;

            const productUrl = `${baseUrl}/product/${encodeURIComponent(alert.product.slug ?? alert.product.id)}`;
            const delivered = await sendBackInStockNotification(
              alert.phoneNumber,
              alert.product.name,
              productUrl
            );
            if (delivered || !config.isProduction) {
              sent++;
            } else {
              // Release claim on production SMS failure so next run can retry
              await prisma.stockAlert
                .updateMany({ where: { id: alert.id }, data: { notifiedAt: null } })
                .catch(() => undefined);
            }
          })
        );
      }

      if (alerts.length < BATCH_SIZE) break;
    }

    if (sent > 0) {
      logger.info({ productCount: uniqueIds.length, sent }, 'Back-in-stock SMS alerts dispatched');
    }
    return { sent };
  } catch (error) {
    logger.error(
      { message: error instanceof Error ? error.message : String(error), productIds: uniqueIds },
      'Failed to dispatch back-in-stock alerts'
    );
    return { sent };
  }
}
