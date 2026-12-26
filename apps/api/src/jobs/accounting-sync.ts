// Accounting sync job: Sepidar → shop catalog.
//
// Sepidar is the source of truth for product price/stock. Run manually:
//   pnpm --filter api sync:accounting            # apply changes
//   pnpm --filter api sync:accounting -- --dry-run
//   pnpm --filter api sync:accounting -- --force # bypass >30% drop circuit breaker
import type { Prisma } from '@prisma/client';
import { cleanPersianText } from '@technokhan/shared';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  applySepidarMarkup,
  isValidSepidarPrice,
  SepidarClient,
} from '../services/accounting/sepidar';
import { enrichProductRecord } from '../services/seo/product-enricher';
import { revalidateStorefront, submitUrlsToIndexNow } from '../services/seo/indexing';
import { notifyRestockedProducts } from '../services/stock-alerts';

const dryRun = process.argv.includes('--dry-run');
const forceRun = process.argv.includes('--force');
const WRITE_BATCH_SIZE = 25;
const SEPIDAR_SYNC_LOCK_ID = 491827361;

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

async function run() {
  // Singleton Postgres advisory lock prevents overlapping cron/manual sync collisions
  const lockRows = await prisma.$queryRaw<Array<{ locked: boolean }>>`
    SELECT pg_try_advisory_lock(${SEPIDAR_SYNC_LOCK_ID}) AS locked
  `;
  if (!lockRows[0]?.locked) {
    logger.warn('Sepidar sync skipped: another sync instance holds the advisory lock');
    return;
  }

  try {
    const client = new SepidarClient();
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
        `Sepidar circuit breaker tripped: only ${matchedActiveCount}/${activeWithSku.length} active SKUs matched (pass --force to override)`
      );
    }

    const seenProductIds = new Set<string>();
    const toCreate: Prisma.ProductCreateInput[] = [];
    const toUpdate: Array<{
      id: string;
      price: number;
      discountPrice: number | null;
      stock: number;
      wasOutOfStock: boolean;
    }> = [];
    let unchanged = 0;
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
          { minValidPrice: config.sepidar.minValidPrice, autoActivateReadyDrafts: false }
        );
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
          isActive: false,
          specifications: enrichedDraft.specifications as unknown as Prisma.InputJsonValue,
          features: enrichedDraft.features,
          tags: enrichedDraft.tags,
        });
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
      if (seenProductIds.has(row.id)) continue;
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
      if (restockedIds.length > 0) {
        await notifyRestockedProducts(restockedIds);
      }

      if (toCreate.length > 0 || toUpdate.length > 0) {
        await revalidateStorefront({
          tags: ['products', 'categories', 'brands'],
          paths: ['/', '/shop', '/categories', '/brands', '/sitemap.xml', '/torob.xml', '/emalls.xml', '/merchant-feed.xml'],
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

    const summary = {
      total: items.length,
      priceListId: config.sepidar.priceListId,
      markupPercent: config.sepidar.priceMarkupPercent,
      minValidPrice: config.sepidar.minValidPrice,
      pricedInSaleType,
      created: toCreate.length,
      updated: toUpdate.length,
      unchanged,
      unpricedZeroed,
      unmatchedZeroed,
      dryRun,
    };
    logger.info(summary, 'accounting sync complete');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await prisma.$queryRaw`SELECT pg_advisory_unlock(${SEPIDAR_SYNC_LOCK_ID})`.catch(() => undefined);
  }
}

run()
  .catch((error) => {
    const safeMsg = error instanceof Error ? error.message : String(error);
    logger.error({ message: safeMsg }, 'accounting sync failed');
    console.error(safeMsg);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
