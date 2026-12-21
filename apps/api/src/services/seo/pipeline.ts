import type { Prisma } from '@prisma/client';
import {
  STORE_BRANDS,
  STORE_CATEGORIES,
  categoryForRawName,
  findStoreBrand,
  type SeoAutomationRunItem,
  type SeoHealthSummary,
  type SeoJobType,
  type SeoProductAuditItem,
} from '@technokhan/shared';
import { config } from '../../config';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { invalidateArticleCache, invalidateCatalogCache } from '../../lib/catalog-cache';
import {
  enrichProductRecord,
  isSepidarPlaceholderDescription,
  scoreProductSeo,
} from './product-enricher';
import {
  generateCategoryBuyingGuides,
  syncExistingArticlesSeoAndLinks,
} from './content-generator';
import { syncWordPressLegacyRedirects } from './redirect-guard';
import { pingWebSubHub, revalidateStorefront, submitUrlsToIndexNow } from './indexing';

const WRITE_BATCH_SIZE = 25;

async function recordRun<T extends Record<string, unknown>>(
  jobType: SeoJobType,
  trigger: string,
  fn: () => Promise<{ itemsScanned: number; itemsUpdated: number; summary: T }>
): Promise<{ runId: string; itemsScanned: number; itemsUpdated: number; summary: T }> {
  const started = await prisma.seoAutomationRun.create({
    data: {
      jobType,
      trigger,
      status: 'running',
    },
  });

  try {
    const result = await fn();
    await prisma.seoAutomationRun.update({
      where: { id: started.id },
      data: {
        status: 'completed',
        itemsScanned: result.itemsScanned,
        itemsUpdated: result.itemsUpdated,
        summary: result.summary as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });
    return { runId: started.id, ...result };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.seoAutomationRun
      .update({
        where: { id: started.id },
        data: {
          status: 'failed',
          errorMessage: message,
          completedAt: new Date(),
        },
      })
      .catch(() => undefined);
    throw err;
  }
}

/**
 * Enriches all active products + in-stock Sepidar drafts (and optionally all drafts),
 * activates in-stock drafts that pass the SEO quality gate & have images, busts caches,
 * and submits changed URLs to IndexNow.
 */
export async function runProductEnrichmentJob(
  trigger = 'manual',
  options: { includeOutOfStockDrafts?: boolean } = {}
) {
  return recordRun('product_enrichment', trigger, async () => {
    const includeAll = options.includeOutOfStockDrafts ?? true;
    const where: Prisma.ProductWhereInput = includeAll
      ? {}
      : {
          OR: [{ isActive: true }, { isActive: false, stock: { gt: 0 } }],
        };

    const rows = await prisma.product.findMany({ where });
    const updates: Array<{
      id: string;
      slug: string | null;
      data: Prisma.ProductUpdateInput;
      willBeActive: boolean;
    }> = [];

    let activatedDrafts = 0;
    let draftsAwaitingImages = 0;
    const usedActiveTitles = new Set<string>();

    const makeUniqueSeoTitle = (baseTitle: string, row: (typeof rows)[number]): string => {
      const normalized = baseTitle.trim();
      if (!usedActiveTitles.has(normalized.toLowerCase())) {
        usedActiveTitles.add(normalized.toLowerCase());
        return normalized;
      }
      const slugMatch = (row.slug ?? '').match(/(?:model-)?([a-z0-9]{2,12})$/i);
      const token =
        row.sku && row.sku.length <= 10
          ? `کد ${row.sku}`
          : slugMatch?.[1]
            ? `مدل ${slugMatch[1].toUpperCase()}`
            : `کد ${row.id.slice(-4)}`;
      const maxPrefix = Math.max(18, 45 - token.length - 3);
      const prefix =
        normalized.length > maxPrefix
          ? normalized.slice(0, maxPrefix).replace(/\s+\S*$/, '').trim() || normalized.slice(0, maxPrefix).trim()
          : normalized;
      const candidate = `${prefix} (${token})`;
      usedActiveTitles.add(candidate.toLowerCase());
      return candidate;
    };

    for (const row of rows) {
      const enriched = enrichProductRecord(row, {
        minValidPrice: config.sepidar.minValidPrice,
        autoActivateReadyDrafts: true,
      });

      const willBeActive = row.isActive || enriched.shouldActivate;
      const uniqueSeoTitle = willBeActive
        ? makeUniqueSeoTitle(enriched.seoTitle, row)
        : enriched.seoTitle;
      const titleChanged = uniqueSeoTitle !== (row.seoTitle ?? '');

      if (!row.isActive && row.stock > 0 && row.images.length === 0) {
        draftsAwaitingImages++;
      }

      if (!enriched.changed && !titleChanged && row.seoScore === enriched.seoScore) continue;

      if (enriched.shouldActivate) activatedDrafts++;

      updates.push({
        id: row.id,
        slug: row.slug,
        willBeActive,
        data: {
          name: enriched.name,
          nameEn: enriched.nameEn,
          category: enriched.category,
          shortDescription: enriched.shortDescription,
          description: enriched.description,
          seoTitle: uniqueSeoTitle,
          seoDescription: enriched.seoDescription,
          brand: enriched.brand,
          specifications: enriched.specifications as unknown as Prisma.InputJsonValue,
          features: enriched.features,
          tags: enriched.tags,
          seoScore: enriched.seoScore,
          seoUpdatedAt: new Date(),
          ...(enriched.shouldActivate ? { isActive: true } : {}),
        },
      });
    }

    for (let i = 0; i < updates.length; i += WRITE_BATCH_SIZE) {
      const batch = updates.slice(i, i + WRITE_BATCH_SIZE);
      await prisma.$transaction(
        batch.map((item) => prisma.product.update({ where: { id: item.id }, data: item.data }))
      );
    }

    const changedPaths = updates
      .filter((u) => u.willBeActive)
      .map((u) => `/product/${u.slug ?? u.id}`);

    if (updates.length > 0) {
      invalidateCatalogCache();
      await revalidateStorefront({
        tags: ['products', 'categories', 'brands'],
        paths: ['/', '/shop', '/categories', '/brands', '/sitemap.xml'],
      });
    }

    const indexNow =
      changedPaths.length > 0
        ? await submitUrlsToIndexNow(changedPaths.slice(0, 500))
        : { submitted: 0, accepted: true };

    return {
      itemsScanned: rows.length,
      itemsUpdated: updates.length,
      summary: {
        scanned: rows.length,
        updated: updates.length,
        activatedDrafts,
        draftsAwaitingImages,
        indexNow,
      },
    };
  });
}

/** Enriches a single product immediately from `/admin/seo` and revalidates its route. */
export async function enrichSingleProductById(productId: string) {
  const row = await prisma.product.findUnique({ where: { id: productId } });
  if (!row) return null;

  const enriched = enrichProductRecord(row, {
    minValidPrice: config.sepidar.minValidPrice,
    autoActivateReadyDrafts: true,
  });

  const updated = await prisma.product.update({
    where: { id: row.id },
    data: {
      name: enriched.name,
      nameEn: enriched.nameEn,
      category: enriched.category,
      shortDescription: enriched.shortDescription,
      description: enriched.description,
      seoTitle: enriched.seoTitle,
      seoDescription: enriched.seoDescription,
      brand: enriched.brand,
      specifications: enriched.specifications as unknown as Prisma.InputJsonValue,
      features: enriched.features,
      tags: enriched.tags,
      seoScore: enriched.seoScore,
      seoUpdatedAt: new Date(),
      ...(enriched.shouldActivate ? { isActive: true } : {}),
    },
  });

  invalidateCatalogCache();
  const productPath = `/product/${updated.slug ?? updated.id}`;
  await revalidateStorefront({
    tags: ['products', `product:${updated.slug ?? updated.id}`],
    paths: [productPath, '/shop'],
  });
  if (updated.isActive) {
    void submitUrlsToIndexNow([productPath]);
  }

  return { product: updated, enriched };
}

/** Runs article enrichment, bidirectional product linking, and buying-guide generation. */
export async function runContentGenerationJob(trigger = 'manual') {
  return recordRun('content_generation', trigger, async () => {
    const existingSync = await syncExistingArticlesSeoAndLinks();
    const guides = await generateCategoryBuyingGuides({
      maxNewGuides: 25,
      refreshAutoGenerated: true,
    });
    const redirects = await syncWordPressLegacyRedirects();

    const allUrls = [...new Set([...existingSync.urls, ...guides.urls])];
    invalidateArticleCache();
    await revalidateStorefront({
      tags: ['articles'],
      paths: ['/', '/blog', '/sitemap.xml', ...allUrls.slice(0, 30)],
    });

    const indexNow =
      allUrls.length > 0 ? await submitUrlsToIndexNow(allUrls) : { submitted: 0, accepted: true };
    const webSub = allUrls.length > 0 ? await pingWebSubHub('/blog/rss.xml') : { accepted: true };

    return {
      itemsScanned: existingSync.scanned + guides.categoriesChecked,
      itemsUpdated: existingSync.updated + guides.created + guides.refreshed,
      summary: {
        articlesEnriched: existingSync.updated,
        buyingGuidesCreated: guides.created,
        buyingGuidesRefreshed: guides.refreshed,
        skippedQualityGate: guides.skippedQualityGate,
        legacyRedirectsSynced: redirects.createdOrUpdated,
        indexNow,
        webSub,
      },
    };
  });
}

/** Syncs WordPress legacy root post redirects (`/<slug>` → `/blog/<slug>`). */
export async function runRedirectSyncJob(trigger = 'manual') {
  return recordRun('redirect_sync', trigger, async () => {
    const res = await syncWordPressLegacyRedirects();
    return {
      itemsScanned: res.scanned,
      itemsUpdated: res.createdOrUpdated,
      summary: res,
    };
  });
}

/** Pushes all canonical public URLs (home, shop, categories, brands, articles, products) to IndexNow. */
export async function runIndexNowPushJob(trigger = 'manual') {
  return recordRun('indexnow_push', trigger, async () => {
    const [products, articles] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, slug: true, brand: true },
      }),
      prisma.article.findMany({
        where: { isActive: true },
        select: { slug: true },
      }),
    ]);

    const discoveredBrandSlugs = new Set<string>(STORE_BRANDS.map((b) => b.id));
    for (const p of products) {
      if (!p.brand) continue;
      const known = findStoreBrand(p.brand);
      if (known) discoveredBrandSlugs.add(known.id);
      else if (/^[a-z0-9-]+$/i.test(p.brand.trim())) discoveredBrandSlugs.add(p.brand.trim().toLowerCase());
    }

    const paths = [
      '/',
      '/shop',
      '/categories',
      '/brands',
      '/blog',
      '/about',
      '/contact',
      '/faq',
      '/llms.txt',
      ...STORE_CATEGORIES.map((c) => `/category/${c.slug}`),
      ...[...discoveredBrandSlugs].map((b) => `/brand/${b}`),
      ...articles.map((a) => `/blog/${a.slug}`),
      ...products.map((p) => `/product/${p.slug ?? p.id}`),
    ];

    const revalidate = await revalidateStorefront({
      tags: ['products', 'categories', 'brands', 'articles'],
      paths: ['/', '/shop', '/blog', '/categories', '/brands', '/sitemap.xml'],
    });
    const [indexNow, webSub] = await Promise.all([
      submitUrlsToIndexNow(paths),
      pingWebSubHub('/blog/rss.xml'),
    ]);

    return {
      itemsScanned: paths.length,
      itemsUpdated: indexNow.submitted,
      summary: {
        urlCount: paths.length,
        revalidate,
        indexNow,
        webSub,
      },
    };
  });
}

/** Executes the full end-to-end SEO automation pipeline in sequence. */
export async function runFullSeoPipeline(trigger = 'manual') {
  return recordRun('full_pipeline', trigger, async () => {
    logger.info({ trigger }, 'Starting full SEO automation pipeline');

    const enrichment = await runProductEnrichmentJob(trigger);
    const content = await runContentGenerationJob(trigger);
    const redirects = await syncWordPressLegacyRedirects();
    const indexPush = await runIndexNowPushJob(trigger);

    return {
      itemsScanned: enrichment.itemsScanned + content.itemsScanned,
      itemsUpdated:
        enrichment.itemsUpdated + content.itemsUpdated + redirects.createdOrUpdated,
      summary: {
        enrichment: enrichment.summary,
        content: content.summary,
        redirects,
        indexing: indexPush.summary,
      },
    };
  });
}

/** Live SEO Health Dashboard aggregator for `/admin/seo`. */
export async function getSeoHealthSummary(): Promise<SeoHealthSummary> {
  const [
    allProducts,
    articles,
    redirectsAgg,
    activeRedirectsCount,
    totalRedirectsCount,
    recentRuns,
  ] = await Promise.all([
    prisma.product.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        seoScore: true,
        category: true,
        brand: true,
        price: true,
        stock: true,
        images: true,
        specifications: true,
        tags: true,
        isActive: true,
      },
    }),
    prisma.article.findMany({
      select: {
        id: true,
        isActive: true,
        isAutoGenerated: true,
        relatedProductIds: true,
        faq: true,
      },
    }),
    prisma.seoRedirect.aggregate({ _sum: { hitCount: true } }),
    prisma.seoRedirect.count({ where: { isActive: true } }),
    prisma.seoRedirect.count(),
    prisma.seoAutomationRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 12,
    }),
  ]);

  let active = 0;
  let inStockActive = 0;
  let draftTotal = 0;
  let draftInStockReady = 0;
  let draftInStockNeedsImage = 0;
  let scoreSum = 0;
  let withSeoTitle = 0;
  let withSeoDescription = 0;
  let withSpecifications = 0;
  let withBrand = 0;
  let withTags = 0;
  let withMappedCategory = 0;
  let placeholderDescriptions = 0;

  for (const p of allProducts) {
    const specCount = Array.isArray(p.specifications) ? p.specifications.length : 0;
    const mapped = Boolean(categoryForRawName(p.category));
    const computedScore =
      p.seoScore > 0
        ? p.seoScore
        : scoreProductSeo({
            slug: p.slug,
            seoTitle: p.seoTitle,
            seoDescription: p.seoDescription,
            description: p.description,
            brand: p.brand,
            canonicalCategory: mapped,
            specCount,
            tagCount: p.tags.length,
            imageCount: p.images.length,
            price: p.price,
          }).score;

    if (p.isActive) {
      active++;
      if (p.stock > 0) inStockActive++;
      scoreSum += computedScore;
      if (p.seoTitle && p.seoTitle.length >= 15) withSeoTitle++;
      if (p.seoDescription && p.seoDescription.length >= 80) withSeoDescription++;
      if (specCount >= 4) withSpecifications++;
      if (p.brand && p.brand.trim()) withBrand++;
      if (p.tags.length >= 3) withTags++;
      if (mapped) withMappedCategory++;
      if (isSepidarPlaceholderDescription(p.description)) placeholderDescriptions++;
    } else {
      draftTotal++;
      if (p.stock > 0 && p.price >= config.sepidar.minValidPrice) {
        if (p.images.length > 0) draftInStockReady++;
        else draftInStockNeedsImage++;
      }
    }
  }

  const avgSeoScore = active > 0 ? Math.round(scoreSum / active) : 100;
  const activeArticles = articles.filter((a) => a.isActive);
  const articleBonus = activeArticles.length >= 15 ? 100 : Math.round((activeArticles.length / 15) * 100);
  const redirectBonus = activeRedirectsCount >= 10 ? 100 : 80;
  const overallScore = Math.min(
    100,
    Math.round(avgSeoScore * 0.75 + articleBonus * 0.15 + redirectBonus * 0.1)
  );

  const formattedRuns: SeoAutomationRunItem[] = recentRuns.map((run) => ({
    id: run.id,
    jobType: run.jobType,
    trigger: run.trigger,
    status: run.status,
    itemsScanned: run.itemsScanned,
    itemsUpdated: run.itemsUpdated,
    summary: (run.summary as Record<string, unknown> | null) ?? null,
    errorMessage: run.errorMessage,
    startedAt: run.startedAt.toISOString(),
    completedAt: run.completedAt ? run.completedAt.toISOString() : null,
  }));

  return {
    overallScore,
    products: {
      total: allProducts.length,
      active,
      inStockActive,
      outOfStockActive: Math.max(0, active - inStockActive),
      draftTotal,
      draftInStockReady,
      draftInStockNeedsImage,
      avgSeoScore,
      withSeoTitle,
      withSeoDescription,
      withSpecifications,
      withBrand,
      withTags,
      withMappedCategory,
      placeholderDescriptions,
    },
    articles: {
      total: articles.length,
      active: activeArticles.length,
      autoGenerated: activeArticles.filter((a) => a.isAutoGenerated).length,
      withRelatedProducts: activeArticles.filter((a) => a.relatedProductIds.length > 0).length,
      withFaq: activeArticles.filter((a) => Array.isArray(a.faq) && a.faq.length > 0).length,
    },
    redirects: {
      total: totalRedirectsCount,
      active: activeRedirectsCount,
      totalHits: redirectsAgg._sum.hitCount ?? 0,
    },
    integrations: {
      gaMeasurementId: config.seo.gaMeasurementId || null,
      indexNowConfigured: Boolean(config.seo.indexNowKey),
      indexNowKey: config.seo.indexNowKey || null,
      cronEnabled: config.seo.cronEnabled,
      cronIntervalHours: config.seo.cronIntervalHours,
      feeds: [
        { label: 'نقشه سایت اصلی (Google Sitemap)', path: '/sitemap.xml', description: 'تمام صفحات عمومی، محصولات، دسته‌بندی‌ها، برندها و مقالات' },
        { label: 'ایندکس نقشه سایت (WordPress Legacy)', path: '/sitemap_index.xml', description: 'سازگار با آدرس قدیمی ثبت‌شده در Search Console' },
        { label: 'فید محصولات ترب (Torob)', path: '/torob.xml', description: 'سینک خودکار قیمت و موجودی با سپیدار' },
        { label: 'فید محصولات ایمالز (Emalls)', path: '/emalls.xml', description: 'خروجی استاندارد XML برای موتور جستجوی خرید ایمالز' },
        { label: 'فید Google Merchant Center', path: '/merchant-feed.xml', description: 'فید استاندارد RSS 2.0 با namespace گوگل مرچنت (ریال)' },
        { label: 'فید RSS مجله تکنو خان', path: '/blog/rss.xml', description: 'خروجی استاندارد خبرخوان مقالات با پشتیبانی آنی WebSub' },
        { label: 'نمایه‌ساز هوش مصنوعی (llms.txt)', path: '/llms.txt', description: 'فهرست ساختاریافته برندها، دسته‌ها و راهنماها برای ChatGPT، Perplexity و Gemini' },
        { label: 'کاتالوگ کامل هوش مصنوعی (llms-full.txt)', path: '/llms-full.txt', description: 'خروجی کامل کالاهای فعال و مقالات برای موتورهای جستجوی هوش مصنوعی (GEO)' },
      ],
    },
    recentRuns: formattedRuns,
  };
}

/** Paginated product SEO audit inspector for `/admin/seo`. */
export async function getSeoProductAuditList(query: {
  page: number;
  limit: number;
  filter?: 'all' | 'needs_attention' | 'draft_needs_image' | 'optimized';
  search?: string;
}): Promise<{ items: SeoProductAuditItem[]; total: number }> {
  const where: Prisma.ProductWhereInput = {};

  if (query.filter === 'draft_needs_image') {
    where.isActive = false;
    where.stock = { gt: 0 };
  } else if (query.filter === 'needs_attention') {
    where.isActive = true;
    where.seoScore = { lt: 85 };
  } else if (query.filter === 'optimized') {
    where.isActive = true;
    where.seoScore = { gte: 85 };
  } else {
    where.OR = [{ isActive: true }, { isActive: false, stock: { gt: 0 } }];
  }

  if (query.search) {
    where.AND = [
      {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { sku: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { brand: { contains: query.search, mode: 'insensitive' } },
          { category: { contains: query.search, mode: 'insensitive' } },
        ],
      },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ stock: 'desc' }, { seoScore: 'asc' }, { updatedAt: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.product.count({ where }),
  ]);

  const items: SeoProductAuditItem[] = rows.map((p) => {
    const specCount = Array.isArray(p.specifications) ? p.specifications.length : 0;
    const tax = categoryForRawName(p.category);
    const evaluated = scoreProductSeo({
      slug: p.slug,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      description: p.description,
      brand: p.brand,
      canonicalCategory: Boolean(tax),
      specCount,
      tagCount: p.tags.length,
      imageCount: p.images.length,
      price: p.price,
    });

    return {
      id: p.id,
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      category: tax?.name ?? p.category,
      canonicalCategorySlug: tax?.slug ?? null,
      brand: p.brand,
      price: p.price,
      stock: p.stock,
      isActive: p.isActive,
      imageCount: p.images.length,
      seoScore: p.seoScore > 0 ? p.seoScore : evaluated.score,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      hasSpecs: specCount >= 4,
      hasPlaceholderDesc: isSepidarPlaceholderDescription(p.description),
      issues: evaluated.issues,
    };
  });

  return { items, total };
}
