// Accounting sync job: Sepidar → shop catalog.
//
// Sepidar is the source of truth for product price/stock. Run manually:
//   pnpm --filter api sync:accounting            # apply changes
//   pnpm --filter api sync:accounting -- --dry-run
// Or on a cron every N minutes (see docs/wordpress-migration.md §فاز ۴).
import type { Prisma } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  applySepidarMarkup,
  isValidSepidarPrice,
  SepidarClient,
} from '../services/accounting/sepidar';

const dryRun = process.argv.includes('--dry-run');
const WRITE_BATCH_SIZE = 25;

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
  const client = new SepidarClient();
  const items = await client.fetchItems();
  const stocks =
    client.hasSeparateStockEndpoint() || items.some((i) => i.stock === undefined)
      ? await client.fetchStocks()
      : new Map<string, number>();

  // Preload all products in one query so unpriced or unmatched rows can also be zeroed out.
  const existingRows = await prisma.product.findMany({
    select: { id: true, sku: true, name: true, price: true, discountPrice: true, stock: true },
  });
  const existingBySku = new Map<string, Array<(typeof existingRows)[number]>>();
  for (const row of existingRows) {
    if (!row.sku) continue;
    const list = existingBySku.get(row.sku);
    if (list) list.push(row);
    else existingBySku.set(row.sku, [row]);
  }

  const seenProductIds = new Set<string>();
  const toCreate: Prisma.ProductCreateInput[] = [];
  const toUpdate: Array<{
    id: string;
    price: number;
    discountPrice: number | null;
    stock: number;
    name: string;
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
      // Draft: a human reviews name/description/images before it goes live.
      toCreate.push({
        name: item.name,
        nameEn: item.name.slice(0, 200),
        description: 'این محصول به‌صورت خودکار از نرم‌افزار حسابداری (سپیدار) ایجاد شده و در انتظار تکمیل توضیحات است.',
        descriptionEn: item.name.slice(0, 200),
        price: hasValidPrice ? candidatePrice : 0,
        stock: hasValidPrice ? rawStock : 0,
        category: item.group ?? 'عمومی',
        brand: null,
        sku: item.code,
        slug: slugify(item.code),
        isActive: false,
        tags: item.barcode ? [item.barcode] : [],
      });
      continue;
    }

    for (const existing of matches) {
      seenProductIds.add(existing.id);

      // Only items with a valid retail price in the configured SaleTypeCode may be purchased;
      // items with 0 or 1-Rial placeholder prices are marked out of stock (stock = 0).
      const nextPrice = hasValidPrice ? candidatePrice : existing.price;
      const nextDiscountPrice = null;
      const nextStock = hasValidPrice ? rawStock : 0;
      const nextName = item.name;

      if (!hasValidPrice && existing.stock > 0) {
        unpricedZeroed++;
      }

      if (
        nextPrice === existing.price &&
        nextDiscountPrice === existing.discountPrice &&
        nextStock === existing.stock &&
        existing.name === nextName
      ) {
        unchanged++;
        continue;
      }

      toUpdate.push({
        id: existing.id,
        price: nextPrice,
        discountPrice: nextDiscountPrice,
        stock: nextStock,
        name: nextName,
      });
    }
  }

  // Products absent from Sepidar's inventory response also cannot be purchased under SaleTypeCode=8.
  for (const row of existingRows) {
    if (seenProductIds.has(row.id)) continue;
    if (row.stock === 0 && row.discountPrice === null) continue;
    unmatchedZeroed++;
    toUpdate.push({
      id: row.id,
      price: row.price,
      discountPrice: null,
      stock: 0,
      name: row.name,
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
              name: entry.name,
            },
          })
        )
      );
    });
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
}

run()
  .catch((error) => {
    logger.error({ err: error }, 'accounting sync failed');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
