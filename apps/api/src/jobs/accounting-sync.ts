// Accounting sync job: Sepidar → shop catalog.
//
// Sepidar is the source of truth for product price/stock. Run manually:
//   pnpm --filter api sync:accounting            # apply changes
//   pnpm --filter api sync:accounting -- --dry-run
// Or on a cron every N minutes (see docs/wordpress-migration.md §فاز ۴).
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
  if (items.length === 0) {
    throw new Error('Sepidar returned 0 inventory items; aborting sync to protect existing catalog stock');
  }
  const stocks =
    client.hasSeparateStockEndpoint() || items.some((i) => i.stock === undefined)
      ? await client.fetchStocks()
      : new Map<string, number>();

  // Preload all products in one query so unpriced or unmatched rows can also be zeroed out.
  // Note: Sepidar is authoritative ONLY for price and stock. User-friendly product names,
  // English subtitles, categories, and SEO metadata are never overwritten back to raw Sepidar values.
  const existingRows = await prisma.product.findMany({
    select: {
      id: true,
      slug: true,
      sku: true,
      price: true,
      discountPrice: true,
      stock: true,
      isActive: true,
    },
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
      const generatedSlug = slugify(item.code);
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
      // Draft: pre-enriched with user-friendly name, clean category, SEO metadata, brand, and specs.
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

      // Only items with a valid retail price in the configured SaleTypeCode may be purchased;
      // items with 0 or 1-Rial placeholder prices are marked out of stock (stock = 0).
      const nextPrice = hasValidPrice ? candidatePrice : existing.price;
      const nextDiscountPrice = null;
      const nextStock = hasValidPrice ? rawStock : 0;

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
}

run()
  .catch((error) => {
    logger.error({ err: error }, 'accounting sync failed');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
