import type { Prisma } from '@prisma/client';
import { cleanPersianText } from '@technokhan/shared';
import { config } from '../../config';
import { invalidateCatalogCache } from '../../lib/catalog-cache';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { enrichProductRecord } from '../seo/product-enricher';
import { revalidateStorefront, submitUrlsToIndexNow } from '../seo/indexing';
import { notifyRestockedProducts } from '../stock-alerts';
import { applySepidarMarkup, isValidSepidarPrice, SepidarClient } from './sepidar';

const WRITE_BATCH_SIZE = 25;
const SEPIDAR_SYNC_LOCK_ID = 491827361;

export type SepidarSyncTrigger = 'cron' | 'manual' | 'startup' | 'cli';

export interface SepidarSyncOptions {
  trigger: SepidarSyncTrigger;
  dryRun?: boolean;
  force?: boolean;
  client?: SepidarClient;
}

export interface SepidarSyncSummary {
  total: number;
  priceListId: number;
  markupPercent: number;
  minValidPrice: number;
  pricedInSaleType: number;
  created: number;
  skippedNew: number;
  updated: number;
  unchanged: number;
  unpricedZeroed: number;
  unmatchedZeroed: number;
  restockedCount: number;
  newSkusSample: string[];
  autoCreateNew: boolean;
  autoActivateNew: boolean;
  dryRun: boolean;
  trigger: SepidarSyncTrigger;
}

let inProcessRunning = false;

export function isSepidarSyncRunning(): boolean {
  return inProcessRunning;
}

function slugify(code: string): string | null {
  const slug = code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length >= 2 ? slug : null;
}

async function runInBatches<T>(items: T[], batchSize: number, handler: (batch: T[]) => Promise<void>) {
  for (let index = 0; index < items.length; index += batchSize) {
    await handler(items.slice(index, index + batchSize));
  }
}

function sanitizeSyncError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/(password|token|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1=<REDACTED>')
    .slice(0, 1000);
}

/**
 * Synchronizes prices, stock levels, and newly added Sepidar ERP products into PostgreSQL.
 * Protected by both an in-process mutex and a PostgreSQL advisory lock, records every run
 * inside `SeoAutomationRun` (`jobType = 'sepidar_sync'`), flushes API catalog cache,
 * notifies restock SMS subscribers, and triggers Next.js ISR + IndexNow revalidation.
 */
export async function runSepidarSync(options: SepidarSyncOptions): Promise<SepidarSyncSummary | null> {
  if (inProcessRunning) {
    logger.warn({ trigger: options.trigger }, 'Sepidar sync skipped: in-process run already active');
    return null;
  }

  inProcessRunning = true;
  const startedAt = new Date();
  const dryRun = Boolean(options.dryRun);
  const forceRun = Boolean(options.force);
  const autoCreateNew = config.sepidar.sync.autoCreateNew;
  const autoActivateNew = config.sepidar.sync.autoActivateNew;
  let runRecordId: string | null = null;
  let advisoryLocked = false;

  try {
    const lockRows = await prisma.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_lock(${SEPIDAR_SYNC_LOCK_ID}) AS locked
    `;
    if (!lockRows[0]?.locked) {
      logger.warn({ trigger: options.trigger }, 'Sepidar sync skipped: another instance holds the advisory lock');
      return null;
    }
    advisoryLocked = true;

    if (!dryRun) {
      const record = await prisma.seoAutomationRun
        .create({
          data: {
            jobType: 'sepidar_sync',
            trigger: options.trigger,
            status: 'running',
            startedAt,
          },
          select: { id: true },
        })
        .catch(() => null);
      runRecordId = record?.id ?? null;
    }

    const client = options.client ?? new SepidarClient();
    const rawItems = await client.fetchItems();
    if (rawItems.length === 0) {
      throw new Error('Sepidar returned 0 inventory items; aborting sync to protect existing catalog stock');
    }

    // Deduplicate incoming Sepidar items by SKU code (summing stock if repeated across warehouses)
    const dedupedMap = new Map<string, (typeof rawItems)[number]>();
    for (const item of rawItems) {
      const prev = dedupedMap.get(item.code);
      if (!prev) {
        dedupedMap.set(item.code, { ...item });
      } else {
        dedupedMap.set(item.code, {
          ...prev,
          sellPrice: item.sellPrice > 0 ? item.sellPrice : prev.sellPrice,
          stock: (prev.stock ?? 0) + (item.stock ?? 0),
        });
      }
    }
    const items = Array.from(dedupedMap.values());

    const stocks =
      client.hasSeparateStockEndpoint() || items.some((i) => i.stock === undefined)
        ? await client.fetchStocks()
        : new Map<string, number>();

    // Preload products AND active unpaid pending order reservations so sync never causes overselling
    const [existingRows, reservedItems] = await Promise.all([
      prisma.product.findMany({
        select: {
          id: true,
          slug: true,
          sku: true,
          price: true,
          discountPrice: true,
          stock: true,
          isActive: true,
        },
      }),
      prisma.orderItem.groupBy({
        by: ['productId'],
        where: {
          order: {
            status: 'pending',
            paymentMethod: 'zarinpal',
            paymentStatus: { not: 'paid' },
          },
        },
        _sum: { quantity: true },
      }),
    ]);

    const reservedQtyByProduct = new Map(
      reservedItems.map((row) => [row.productId, row._sum.quantity ?? 0])
    );

    const existingSlugs = new Set(existingRows.map((r) => r.slug).filter((s): s is string => Boolean(s)));
    const existingBySku = new Map<string, Array<(typeof existingRows)[number]>>();
    for (const row of existingRows) {
      if (!row.sku) continue;
      const list = existingBySku.get(row.sku);
      if (list) list.push(row);
      else existingBySku.set(row.sku, [row]);
    }

    // Circuit breaker: abort if Sepidar returned a truncated response that would wipe >30% of active SKUs
    const activeWithSku = existingRows.filter((r) => r.isActive && r.sku);
    const incomingCodes = new Set(items.map((i) => i.code));
    const matchedActiveCount = activeWithSku.filter((r) => r.sku && incomingCodes.has(r.sku)).length;
    if (!forceRun && activeWithSku.length >= 20 && matchedActiveCount < activeWithSku.length * 0.7) {
      throw new Error(
        `Sepidar circuit breaker tripped: only ${matchedActiveCount}/${activeWithSku.length} active SKUs matched (pass force=true to override)`
      );
    }

    const seenProductIds = new Set<string>();
    const toCreate: Prisma.ProductCreateInput[] = [];
    const newSkusSample: string[] = [];
    const toUpdate: Array<{
      id: string;
      price: number;
      discountPrice: number | null;
      stock: number;
      wasOutOfStock: boolean;
    }> = [];
    let unchanged = 0;
    let skippedNew = 0;
    let pricedInSaleType = 0;
    let unpricedZeroed = 0;
    let unmatchedZeroed = 0;

    for (const item of items) {
      const rawStock = Math.max(0, Math.trunc(item.stock ?? stocks.get(item.code) ?? 0));
      const candidatePrice = applySepidarMarkup(item.sellPrice);
      const hasValidPrice = isValidSepidarPrice(candidatePrice);
      if (hasValidPrice) pricedInSaleType++;

      const matches = existingBySku.get(item.code);
      if (!matches || matches.length === 0) {
        if (!autoCreateNew) {
          skippedNew++;
          continue;
        }

        const cleanName = cleanPersianText(item.name);
        const cleanCategory = cleanPersianText(item.group ?? 'عمومی');
        const baseSlug = slugify(item.code);
        let generatedSlug: string | null = baseSlug;
        if (generatedSlug && existingSlugs.has(generatedSlug)) {
          generatedSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
        }
        if (generatedSlug) existingSlugs.add(generatedSlug);

        const enrichedDraft = enrichProductRecord(
          {
            id: generatedSlug ?? item.code,
            slug: generatedSlug,
            sku: item.code,
            name: cleanName,
            nameEn: '',
            description: '',
            descriptionEn: '',
            shortDescription: null,
            category: cleanCategory,
            brand: null,
            price: hasValidPrice ? candidatePrice : 0,
            stock: hasValidPrice ? rawStock : 0,
            images: [],
            tags: [],
            isActive: false,
          },
          { minValidPrice: config.sepidar.minValidPrice, autoActivateReadyDrafts: autoActivateNew }
        );

        // Only auto-activate new items if explicitly enabled AND priced & in-stock (otherwise keep as draft awaiting photos)
        const shouldActivate =
          autoActivateNew && hasValidPrice && rawStock > 0 && enrichedDraft.shouldActivate;

        toCreate.push({
          name: enrichedDraft.name,
          nameEn: enrichedDraft.nameEn,
          description: enrichedDraft.description,
          descriptionEn: enrichedDraft.nameEn,
          shortDescription: enrichedDraft.shortDescription,
          seoTitle: enrichedDraft.seoTitle,
          seoDescription: enrichedDraft.seoDescription,
          seoScore: enrichedDraft.seoScore,
          seoUpdatedAt: new Date(),
          price: hasValidPrice ? candidatePrice : 0,
          stock: hasValidPrice ? rawStock : 0,
          category: enrichedDraft.category,
          brand: enrichedDraft.brand,
          sku: item.code,
          slug: generatedSlug,
          isActive: shouldActivate,
          specifications: enrichedDraft.specifications as unknown as Prisma.InputJsonValue,
          features: enrichedDraft.features,
          tags: enrichedDraft.tags,
        });
        if (newSkusSample.length < 25) newSkusSample.push(item.code);
        continue;
      }

      for (const existing of matches) {
        seenProductIds.add(existing.id);

        const reserved = reservedQtyByProduct.get(existing.id) ?? 0;
        const effectiveAvailableStock = Math.max(0, rawStock - reserved);
        const nextPrice = hasValidPrice ? candidatePrice : existing.price;
        const nextDiscountPrice = null;
        const nextStock = hasValidPrice ? effectiveAvailableStock : 0;

        if (!hasValidPrice && existing.stock > 0) {
          unpricedZeroed++;
        }

        if (
          nextPrice === existing.price &&
          nextDiscountPrice === existing.discountPrice &&
          nextStock === existing.stock
        ) {
          unchanged++;
          continue;
        }

        toUpdate.push({
          id: existing.id,
          price: nextPrice,
          discountPrice: nextDiscountPrice,
          stock: nextStock,
          wasOutOfStock: existing.stock <= 0,
        });
      }
    }

    for (const row of existingRows) {
      if (!row.sku || seenProductIds.has(row.id)) continue;
      if (row.stock === 0 && row.discountPrice === null) continue;
      unmatchedZeroed++;
      toUpdate.push({
        id: row.id,
        price: row.price,
        discountPrice: null,
        stock: 0,
        wasOutOfStock: false,
      });
    }

    let restockedCount = 0;

    if (!dryRun) {
      await runInBatches(toCreate, WRITE_BATCH_SIZE, async (batch) => {
        await prisma.$transaction(batch.map((data) => prisma.product.create({ data })));
      });
      await runInBatches(toUpdate, WRITE_BATCH_SIZE, async (batch) => {
        await prisma.$transaction(
          batch.map((entry) =>
            prisma.product.update({
              where: { id: entry.id },
              data: {
                price: entry.price,
                discountPrice: entry.discountPrice,
                stock: entry.stock,
              },
            })
          )
        );
      });

      const restockedIds = toUpdate
        .filter((entry) => entry.wasOutOfStock && entry.stock > 0)
        .map((entry) => entry.id);
      restockedCount = restockedIds.length;
      if (restockedIds.length > 0) {
        await notifyRestockedProducts(restockedIds);
      }

      if (toCreate.length > 0 || toUpdate.length > 0) {
        // Flush in-memory API catalog snapshot immediately so storefront & API serve live prices/stock
        invalidateCatalogCache();
        await revalidateStorefront({
          tags: ['products', 'categories', 'brands'],
          paths: [
            '/',
            '/shop',
            '/categories',
            '/brands',
            '/sitemap.xml',
            '/torob.xml',
            '/emalls.xml',
            '/merchant-feed.xml',
          ],
        });
        const updatedIds = new Set(toUpdate.map((u) => u.id));
        const changedActivePaths = existingRows
          .filter((r) => r.isActive && updatedIds.has(r.id))
          .map((r) => `/product/${r.slug ?? r.id}`)
          .slice(0, 300);
        if (changedActivePaths.length > 0) {
          await submitUrlsToIndexNow(changedActivePaths);
        }
      }
    }

    const summary: SepidarSyncSummary = {
      total: items.length,
      priceListId: config.sepidar.priceListId,
      markupPercent: config.sepidar.priceMarkupPercent,
      minValidPrice: config.sepidar.minValidPrice,
      pricedInSaleType,
      created: toCreate.length,
      skippedNew,
      updated: toUpdate.length,
      unchanged,
      unpricedZeroed,
      unmatchedZeroed,
      restockedCount,
      newSkusSample,
      autoCreateNew,
      autoActivateNew,
      dryRun,
      trigger: options.trigger,
    };

    if (runRecordId) {
      await prisma.seoAutomationRun
        .update({
          where: { id: runRecordId },
          data: {
            status: 'completed',
            itemsScanned: summary.total,
            itemsUpdated: summary.created + summary.updated,
            summary: summary as unknown as Prisma.InputJsonValue,
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }

    logger.info(summary, 'Sepidar daily accounting sync completed');
    return summary;
  } catch (error) {
    const safeMessage = sanitizeSyncError(error);
    if (runRecordId) {
      await prisma.seoAutomationRun
        .update({
          where: { id: runRecordId },
          data: {
            status: 'failed',
            errorMessage: safeMessage,
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }
    logger.error({ trigger: options.trigger, error: safeMessage }, 'Sepidar accounting sync failed');
    throw new Error(safeMessage);
  } finally {
    if (advisoryLocked) {
      await prisma.$queryRaw`SELECT pg_advisory_unlock(${SEPIDAR_SYNC_LOCK_ID})`.catch(() => undefined);
    }
    inProcessRunning = false;
  }
}
