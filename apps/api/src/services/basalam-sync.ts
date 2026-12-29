import type { Prisma } from '@prisma/client';
import { config } from '../config';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import {
  applySepidarMarkup,
  isValidSepidarPrice,
  SepidarClient,
  type SepidarItem,
} from './accounting/sepidar';
import {
  BASALAM_PRODUCT_STATUS,
  BasalamClient,
  isBasalamPriorityCohort,
  resolveBasalamCategoryId,
  rialToToman,
  tomanToRial,
  type BasalamBatchUpdateItem,
  type BasalamProduct,
} from './basalam.service';

const BASALAM_SYNC_LOCK_ID = 491827362;

export type BasalamSyncTrigger = 'cron' | 'manual' | 'cli';
export type BasalamPriceSource = 'sepidar_type1' | 'auto' | 'db';
export type BasalamCreateScope = 'beauty_speaker_high' | 'all_instock' | 'instock_and_priority' | 'all_priced';

export interface BasalamSyncOptions {
  trigger: BasalamSyncTrigger;
  dryRun?: boolean;
  /** Sepidar SaleTypeCode to price Basalam products with (defaults to 1 — قیمت تایپ ۱) */
  priceListId?: number;
  /** Percentage markup applied on top of Sepidar Type 1 price (defaults to BASALAM_PRICE_MARKUP_PERCENT) */
  markupPercent?: number;
  /**
   * - `sepidar_type1`: Strict live Sepidar SaleTypeCode=1 (safe for daily cron; fails cleanly if Sepidar is down)
   * - `auto`: Try Sepidar Type 1 first; if Sepidar is offline, fall back to local PostgreSQL priced items
   * - `db`: Use local PostgreSQL catalog only (does not touch Sepidar)
   */
  source?: BasalamPriceSource;
  /** When true, uploads missing catalog products (e.g. Beauty, Speakers, High-Price) to Basalam */
  createMissing?: boolean;
  scope?: BasalamCreateScope;
  /** Hard cap on how many new products may be created per run */
  maxCreate?: number;
  client?: BasalamClient;
  sepidarClient?: SepidarClient;
}

export interface BasalamSyncSummary {
  trigger: BasalamSyncTrigger;
  dryRun: boolean;
  priceListId: number;
  markupPercent: number;
  requestedSource: BasalamPriceSource;
  resolvedSource: 'sepidar_type1' | 'db';
  vendorId: string;
  vendorTitle: string;
  vendorStatus: string;
  basalamTotal: number;
  matchedBySku: number;
  matchedByTitle: number;
  unmatchedBasalam: number;
  updated: number;
  unchanged: number;
  updateErrors: number;
  createCandidates: number;
  created: number;
  createErrors: number;
  updatedSample: Array<{
    basalamId: number;
    sku: string;
    title: string;
    oldPriceToman: number;
    newPriceToman: number;
    oldStock: number;
    newStock: number;
  }>;
  createdSample: Array<{
    sku: string;
    name: string;
    cohort: string;
    categoryId: number;
    priceToman: number;
    stock: number;
    basalamId?: number;
  }>;
}

let inProcessRunning = false;

export function isBasalamSyncRunning(): boolean {
  return inProcessRunning;
}

function normalizeTitleKey(value: string): string {
  return value
    .replace(/\(پس\s*کرایه\)/gi, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\s\-_()/]+/g, ' ')
    .trim()
    .toLowerCase();
}

function estimateWeightGrams(name: string, category?: string | null): { weight: number; packageWeight: number } {
  const t = `${name} ${category ?? ''}`.toLowerCase();
  if (/پارتی\s*باکس|ساندبار|box\s*1009|1020|tps-/.test(t)) return { weight: 2500, packageWeight: 3200 };
  if (/اسپیکر|speaker/.test(t)) return { weight: 650, packageWeight: 850 };
  if (/کیبورد|keyboard/.test(t)) return { weight: 600, packageWeight: 780 };
  if (/سشوار|اتو\s*مو|برس\s*حرارتی|فر\s*کن|رطوبت\s*ساز|وکیوم/.test(t)) return { weight: 550, packageWeight: 720 };
  if (/پاور\s*بانک|پاوربانک/.test(t)) return { weight: 400, packageWeight: 520 };
  if (/چند\s*راهی|سه\s*راهی/.test(t)) return { weight: 450, packageWeight: 580 };
  return { weight: 150, packageWeight: 220 };
}

function sanitizeBasalamError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/(password|token|authorization)\s*[:=]\s*[^\s,;]+/gi, '$1=<REDACTED>')
    .slice(0, 1000);
}

interface CatalogPricingRow {
  sku: string;
  name: string;
  category: string;
  description: string;
  shortDescription: string | null;
  images: string[];
  priceToman: number;
  stock: number;
  fromSepidar: boolean;
}

async function fetchImageBuffer(imageUrl: string): Promise<{ buffer: Buffer; filename: string; mimeType: string } | null> {
  try {
    const abs = imageUrl.startsWith('http')
      ? imageUrl
      : `${config.seo.siteUrl.replace(/\/$/, '')}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
    const res = await fetch(abs, { headers: { Accept: 'image/*' } });
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 512) return null;
    const contentType = res.headers.get('content-type') || 'image/webp';
    const ext = contentType.includes('png') ? 'png' : contentType.includes('jpeg') || contentType.includes('jpg') ? 'jpg' : 'webp';
    return { buffer, filename: `product.${ext}`, mimeType: contentType.split(';')[0] || 'image/webp' };
  } catch {
    return null;
  }
}

/**
 * Synchronizes TechnoKhan's Basalam booth (vendor products) with Sepidar SaleType 1 (قیمت تایپ ۱)
 * prices & real inventory, and optionally publishes missing Beauty, Speaker, and High-Price products.
 */
export async function runBasalamSync(options: BasalamSyncOptions): Promise<BasalamSyncSummary | null> {
  if (inProcessRunning) {
    logger.warn({ trigger: options.trigger }, 'Basalam sync skipped: in-process run already active');
    return null;
  }

  inProcessRunning = true;
  const startedAt = new Date();
  const dryRun = Boolean(options.dryRun);
  const priceListId = options.priceListId ?? config.basalam.sepidarPriceListId;
  const markupPercent = options.markupPercent ?? config.basalam.priceMarkupPercent;
  const requestedSource: BasalamPriceSource = options.source ?? 'sepidar_type1';
  const createMissing = options.createMissing ?? config.basalam.autoCreateNew;
  const scope: BasalamCreateScope = options.scope ?? 'beauty_speaker_high';
  const maxCreate = Math.max(1, Math.min(150, options.maxCreate ?? 25));

  let runRecordId: string | null = null;
  let advisoryLocked = false;

  try {
    const lockRows = await prisma.$queryRaw<Array<{ locked: boolean }>>`
      SELECT pg_try_advisory_lock(${BASALAM_SYNC_LOCK_ID}) AS locked
    `;
    if (!lockRows[0]?.locked) {
      logger.warn({ trigger: options.trigger }, 'Basalam sync skipped: advisory lock held');
      return null;
    }
    advisoryLocked = true;

    if (!dryRun) {
      const record = await prisma.seoAutomationRun
        .create({
          data: {
            jobType: 'basalam_sync',
            trigger: options.trigger,
            status: 'running',
            startedAt,
          },
          select: { id: true },
        })
        .catch(() => null);
      runRecordId = record?.id ?? null;
    }

    const basalam = options.client ?? new BasalamClient();
    const [vendor, basalamProducts, dbProducts] = await Promise.all([
      basalam.getVendorProfile(),
      basalam.listAllProducts(),
      prisma.product.findMany({
        select: {
          sku: true,
          name: true,
          category: true,
          description: true,
          shortDescription: true,
          images: true,
          price: true,
          stock: true,
          isActive: true,
        },
      }),
    ]);

    // 1. Load Sepidar Type-1 inventory (unless source === 'db')
    let sepidarItems: SepidarItem[] = [];
    let resolvedSource: 'sepidar_type1' | 'db' = 'db';
    if (requestedSource !== 'db') {
      try {
        const sep = options.sepidarClient ?? new SepidarClient({ priceListId });
        const raw = await sep.fetchItems();
        if (raw.length === 0) throw new Error('Sepidar returned 0 items for Basalam price list');
        // Deduplicate warehouses by code
        const byCode = new Map<string, SepidarItem>();
        for (const item of raw) {
          const prev = byCode.get(item.code);
          if (!prev) byCode.set(item.code, { ...item });
          else {
            byCode.set(item.code, {
              ...prev,
              sellPrice: item.sellPrice > 0 ? item.sellPrice : prev.sellPrice,
              stock: (prev.stock ?? 0) + (item.stock ?? 0),
            });
          }
        }
        sepidarItems = Array.from(byCode.values());
        resolvedSource = 'sepidar_type1';
      } catch (err) {
        if (requestedSource === 'sepidar_type1') {
          throw new Error(
            `Sepidar SaleTypeCode=${priceListId} unavailable: ${sanitizeBasalamError(err)}`
          );
        }
        logger.warn(
          { err: sanitizeBasalamError(err), priceListId },
          'Sepidar unavailable for Basalam auto sync; falling back to local DB prices'
        );
      }
    }

    // 2. Build merged SKU pricing/metadata map
    const dbBySku = new Map<string, (typeof dbProducts)[number]>();
    for (const p of dbProducts) {
      if (p.sku) dbBySku.set(p.sku.trim(), p);
    }

    const catalogBySku = new Map<string, CatalogPricingRow>();
    const catalogByTitle = new Map<string, CatalogPricingRow>();

    if (resolvedSource === 'sepidar_type1') {
      for (const s of sepidarItems) {
        const dbRow = dbBySku.get(s.code);
        const markedUp = applySepidarMarkup(s.sellPrice, markupPercent);
        const validType1 = isValidSepidarPrice(markedUp);
        const fallbackDbPrice =
          config.basalam.fallbackToSitePrice && dbRow && isValidSepidarPrice(dbRow.price)
            ? applySepidarMarkup(dbRow.price, markupPercent)
            : 0;
        const priceToman = validType1 ? markedUp : fallbackDbPrice;
        const stock = Math.max(0, Math.trunc(s.stock ?? 0));
        const row: CatalogPricingRow = {
          sku: s.code,
          name: dbRow?.name || s.name,
          category: dbRow?.category || s.group || 'گجت‌های هوشمند و لوازم کاربردی',
          description: dbRow?.description || dbRow?.shortDescription || s.name,
          shortDescription: dbRow?.shortDescription ?? null,
          images: dbRow?.images ?? [],
          priceToman,
          stock: priceToman > 0 ? stock : 0,
          fromSepidar: true,
        };
        catalogBySku.set(s.code, row);
        catalogByTitle.set(normalizeTitleKey(row.name), row);
        catalogByTitle.set(normalizeTitleKey(s.name), row);
      }
    } else {
      for (const p of dbProducts) {
        if (!p.sku) continue;
        const priceToman = isValidSepidarPrice(p.price) ? applySepidarMarkup(p.price, markupPercent) : 0;
        const row: CatalogPricingRow = {
          sku: p.sku.trim(),
          name: p.name,
          category: p.category,
          description: p.description || p.shortDescription || p.name,
          shortDescription: p.shortDescription,
          images: p.images,
          priceToman,
          stock: p.stock,
          fromSepidar: false,
        };
        catalogBySku.set(row.sku, row);
        catalogByTitle.set(normalizeTitleKey(row.name), row);
      }
    }

    // 3. Diff existing Basalam booth products against live catalog
    const updates: BasalamBatchUpdateItem[] = [];
    const updatedSample: BasalamSyncSummary['updatedSample'] = [];
    const existingSkusOnBasalam = new Set<string>();
    let matchedBySku = 0;
    let matchedByTitle = 0;
    let unmatchedBasalam = 0;
    let unchanged = 0;

    for (const bp of basalamProducts) {
      let match: CatalogPricingRow | undefined;
      if (bp.sku && catalogBySku.has(bp.sku)) {
        match = catalogBySku.get(bp.sku);
        matchedBySku++;
      } else {
        const key = normalizeTitleKey(bp.title);
        if (catalogByTitle.has(key)) {
          match = catalogByTitle.get(key);
          matchedByTitle++;
        }
      }

      if (!match) {
        unmatchedBasalam++;
        continue;
      }
      existingSkusOnBasalam.add(match.sku);

      if (match.priceToman <= 0) {
        unchanged++;
        continue;
      }

      const targetRial = tomanToRial(match.priceToman);
      const currentRial = bp.primaryPrice ?? bp.price;

      // In `db` fallback mode when site stock is 0 (often because SKU lacks SaleType 8),
      // keep Basalam's existing inventory untouched so we don't wipe active listings,
      // BUT ALWAYS sync `primary_price` so no stale underpriced item stays live!
      if (!match.fromSepidar && match.stock === 0) {
        if (currentRial === targetRial) {
          unchanged++;
          continue;
        }
        updates.push({
          id: bp.id,
          primary_price: targetRial,
        });
        if (updatedSample.length < 25) {
          updatedSample.push({
            basalamId: bp.id,
            sku: match.sku,
            title: bp.title,
            oldPriceToman: rialToToman(currentRial),
            newPriceToman: match.priceToman,
            oldStock: bp.inventory,
            newStock: bp.inventory,
          });
        }
        continue;
      }

      const targetStock = Math.max(0, match.stock);

      if (currentRial === targetRial && bp.inventory === targetStock) {
        unchanged++;
        continue;
      }

      updates.push({
        id: bp.id,
        primary_price: targetRial,
        stock: targetStock,
      });
      if (updatedSample.length < 25) {
        updatedSample.push({
          basalamId: bp.id,
          sku: match.sku,
          title: bp.title,
          oldPriceToman: rialToToman(currentRial),
          newPriceToman: match.priceToman,
          oldStock: bp.inventory,
          newStock: targetStock,
        });
      }
    }

    // 4. Identify missing products eligible for auto-creation (Beauty, Speakers, High-Price, or all in-stock)
    const createCandidates: Array<{ row: CatalogPricingRow; cohort: string; categoryId: number }> = [];
    for (const row of catalogBySku.values()) {
      if (existingSkusOnBasalam.has(row.sku)) continue;
      if (row.priceToman <= 0 || row.images.length === 0) continue;
      if (scope === 'all_instock' && row.stock <= 0) continue;

      const cohort = isBasalamPriorityCohort({
        name: row.name,
        category: row.category,
        priceToman: row.priceToman,
      });

      if (scope === 'beauty_speaker_high') {
        if (!cohort) continue;
        // When live Sepidar Type 1 is available, require stock > 0; in DB-only preview, list with real price & images
        if (row.fromSepidar && row.stock <= 0) continue;
      } else if (scope === 'instock_and_priority') {
        if (row.stock <= 0 && !cohort) continue;
        if (row.fromSepidar && row.stock <= 0) continue;
      }

      createCandidates.push({
        row,
        cohort: cohort ?? 'catalog',
        categoryId: resolveBasalamCategoryId(row.name, row.category),
      });
    }

    createCandidates.sort((a, b) => b.row.priceToman - a.row.priceToman);

    // 5. Execute writes (only when !dryRun)
    let updateErrors = 0;
    let created = 0;
    let createErrors = 0;
    const createdSample: BasalamSyncSummary['createdSample'] = [];

    if (!dryRun) {
      if (updates.length > 0) {
        const res = await basalam.batchUpdateProducts(updates);
        updateErrors = res.filter((r) => r.has_error).length;
      }

      if (createMissing && createCandidates.length > 0) {
        for (const cand of createCandidates.slice(0, maxCreate)) {
          try {
            const uploadedIds: number[] = [];
            for (const imgUrl of cand.row.images.slice(0, 4)) {
              const img = await fetchImageBuffer(imgUrl);
              if (!img) continue;
              const fileId = await basalam.uploadFile(img.buffer, img.filename, img.mimeType, 'product.photo');
              uploadedIds.push(fileId);
            }
            if (uploadedIds.length === 0) {
              createErrors++;
              continue;
            }
            const { weight, packageWeight } = estimateWeightGrams(cand.row.name, cand.row.category);
            const result = await basalam.createProduct({
              name: cand.row.name.slice(0, 118),
              photo: uploadedIds[0]!,
              photos: uploadedIds.slice(1),
              category_id: cand.categoryId,
              status: BASALAM_PRODUCT_STATUS.PUBLISHED,
              preparation_days: 1,
              weight,
              package_weight: packageWeight,
              primary_price: tomanToRial(cand.row.priceToman),
              stock: Math.max(1, cand.row.stock),
              sku: cand.row.sku,
              brief: (cand.row.shortDescription || cand.row.name).slice(0, 200),
              description: cand.row.description.slice(0, 3000),
              is_wholesale: false,
            });
            created++;
            createdSample.push({
              sku: cand.row.sku,
              name: cand.row.name,
              cohort: cand.cohort,
              categoryId: cand.categoryId,
              priceToman: cand.row.priceToman,
              stock: Math.max(1, cand.row.stock),
              basalamId: result.id,
            });
          } catch (err) {
            createErrors++;
            logger.warn(
              { sku: cand.row.sku, err: sanitizeBasalamError(err) },
              'Failed to create Basalam product'
            );
          }
        }
      }
    } else {
      for (const cand of createCandidates.slice(0, 25)) {
        createdSample.push({
          sku: cand.row.sku,
          name: cand.row.name,
          cohort: cand.cohort,
          categoryId: cand.categoryId,
          priceToman: cand.row.priceToman,
          stock: cand.row.stock,
        });
      }
    }

    const summary: BasalamSyncSummary = {
      trigger: options.trigger,
      dryRun,
      priceListId,
      markupPercent,
      requestedSource,
      resolvedSource,
      vendorId: vendor.id,
      vendorTitle: vendor.title,
      vendorStatus: vendor.statusName,
      basalamTotal: basalamProducts.length,
      matchedBySku,
      matchedByTitle,
      unmatchedBasalam,
      updated: dryRun ? updates.length : updates.length - updateErrors,
      unchanged,
      updateErrors,
      createCandidates: createCandidates.length,
      created,
      createErrors,
      updatedSample,
      createdSample,
    };

    if (runRecordId) {
      await prisma.seoAutomationRun
        .update({
          where: { id: runRecordId },
          data: {
            status: 'completed',
            itemsScanned: summary.basalamTotal,
            itemsUpdated: summary.updated + summary.created,
            summary: summary as unknown as Prisma.InputJsonValue,
            completedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }

    logger.info(
      {
        trigger: summary.trigger,
        dryRun: summary.dryRun,
        resolvedSource: summary.resolvedSource,
        priceListId: summary.priceListId,
        basalamTotal: summary.basalamTotal,
        updated: summary.updated,
        created: summary.created,
        createCandidates: summary.createCandidates,
      },
      'Basalam sync completed'
    );
    return summary;
  } catch (error) {
    const safeMessage = sanitizeBasalamError(error);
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
    logger.error({ trigger: options.trigger, error: safeMessage }, 'Basalam sync failed');
    throw new Error(safeMessage);
  } finally {
    if (advisoryLocked) {
      await prisma.$queryRaw`SELECT pg_advisory_unlock(${BASALAM_SYNC_LOCK_ID})`.catch(() => undefined);
    }
    inProcessRunning = false;
  }
}
