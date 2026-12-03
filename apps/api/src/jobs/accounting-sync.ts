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
import { applySepidarMarkup, SepidarClient } from '../services/accounting/sepidar';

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

  // Preload all SKU-mapped products in one indexed query instead of N round-trips.
  const existingRows = await prisma.product.findMany({
    where: { sku: { not: null } },
    select: { id: true, sku: true, name: true, price: true, stock: true },
  });
  const existingBySku = new Map<string, (typeof existingRows)[number]>();
  for (const row of existingRows) {
    if (row.sku && !existingBySku.has(row.sku)) {
      existingBySku.set(row.sku, row);
    }
  }

  const toCreate: Prisma.ProductCreateInput[] = [];
  const toUpdate: Array<{ id: string; price: number; stock: number; name: string }> = [];
  let unchanged = 0;
  const skipped = 0;

  for (const item of items) {
    const stock = item.stock ?? stocks.get(item.code);
    const nextPrice = applySepidarMarkup(item.sellPrice);
    const existing = existingBySku.get(item.code);

    if (!existing) {
      // Draft: a human reviews name/description/images before it goes live.
      toCreate.push({
        name: item.name,
        nameEn: item.name.slice(0, 200),
        description: 'این محصول به‌صورت خودکار از نرم‌افزار حسابداری (سپیدار) ایجاد شده و در انتظار تکمیل توضیحات است.',
        descriptionEn: item.name.slice(0, 200),
        price: nextPrice,
        stock: stock ?? 0,
        category: item.group ?? 'عمومی',
        brand: null,
        sku: item.code,
        slug: slugify(item.code),
        isActive: false,
        tags: item.barcode ? [item.barcode] : [],
      });
      continue;
    }

    const nextStock = stock ?? existing.stock;
    if (nextPrice === existing.price && nextStock === existing.stock && existing.name === item.name) {
      unchanged++;
      continue;
    }

    toUpdate.push({
      id: existing.id,
      price: nextPrice,
      stock: nextStock,
      name: item.name,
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
            data: { price: entry.price, stock: entry.stock, name: entry.name },
          })
        )
      );
    });
  }

  const summary = {
    total: items.length,
    created: toCreate.length,
    updated: toUpdate.length,
    unchanged,
    skipped,
    markupPercent: config.sepidar.priceMarkupPercent,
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
