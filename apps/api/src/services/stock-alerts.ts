import { config } from '../config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { sendBackInStockNotification } from './sms.service';

/**
 * Finds pending StockAlert subscribers for active products that are now in stock,
 * sends each subscriber a single SMS alert, and marks the alert notified.
 * Never throws so callers (admin edits, nightly Sepidar sync) cannot be broken by SMS blips.
 */
export async function notifyRestockedProducts(productIds: string[]): Promise<{ sent: number }> {
  const uniqueIds = [...new Set(productIds)].filter(Boolean);
  if (uniqueIds.length === 0) return { sent: 0 };

  try {
    const alerts = await prisma.stockAlert.findMany({
      where: {
        productId: { in: uniqueIds },
        notifiedAt: null,
        product: { isActive: true, stock: { gt: 0 }, price: { gt: 0 } },
      },
      include: {
        product: { select: { id: true, slug: true, name: true } },
      },
      take: 200,
    });

    if (alerts.length === 0) return { sent: 0 };

    let sent = 0;
    const baseUrl = config.seo.siteUrl || config.webUrl;
    for (const alert of alerts) {
      const productUrl = `${baseUrl}/product/${encodeURIComponent(alert.product.slug ?? alert.product.id)}`;
      const delivered = await sendBackInStockNotification(
        alert.phoneNumber,
        alert.product.name,
        productUrl
      );
      if (delivered || !config.isProduction) {
        await prisma.stockAlert.update({
          where: { id: alert.id },
          data: { notifiedAt: new Date() },
        });
        sent++;
      }
    }

    if (sent > 0) {
      logger.info({ productCount: uniqueIds.length, sent }, 'Back-in-stock SMS alerts dispatched');
    }
    return { sent };
  } catch (error) {
    logger.error({ err: error, productIds: uniqueIds }, 'Failed to dispatch back-in-stock alerts');
    return { sent: 0 };
  }
}
