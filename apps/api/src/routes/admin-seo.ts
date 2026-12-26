import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { seoRedirectSchema } from '@technokhan/shared';
import { prisma } from '../lib/prisma';
import { badRequest, conflict, notFound } from '../lib/errors';
import { apiResponse, parse } from '../lib/validation';
import { idParamSchema, pageQuery } from '../schemas';
import { withSeoPipelineLock } from '../services/seo/scheduler';
import {
  enrichSingleProductById,
  getSeoHealthSummary,
  getSeoProductAuditList,
  runContentGenerationJob,
  runFullSeoPipeline,
  runIndexNowPushJob,
  runProductEnrichmentJob,
  runRedirectSyncJob,
} from '../services/seo/pipeline';
import {
  invalidateRedirectCache,
  normalizeRedirectPath,
  upsertSeoRedirect,
} from '../services/seo/redirect-guard';

const auditProductsQuerySchema = pageQuery(20).extend({
  filter: z.enum(['all', 'needs_attention', 'draft_needs_image', 'optimized']).default('all'),
  search: z.string().trim().min(1).max(100).optional(),
});

const runPipelineBodySchema = z.object({
  jobType: z.enum([
    'full_pipeline',
    'product_enrichment',
    'content_generation',
    'redirect_sync',
    'indexnow_push',
  ]),
  includeOutOfStockDrafts: z.boolean().optional(),
});

const redirectsQuerySchema = pageQuery(25).extend({
  search: z.string().trim().min(1).max(100).optional(),
});

/** Admin-only SEO & Automation endpoints mounted at `/api/v1/admin/seo`. */
export const adminSeoRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/summary', async (_request, reply) => {
    const summary = await getSeoHealthSummary();
    return apiResponse.success(reply, summary);
  });

  fastify.get('/products', async (request, reply) => {
    const q = parse(auditProductsQuerySchema, request.query);
    const { items, total } = await getSeoProductAuditList(q);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.post('/products/:id/enrich', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    const res = await enrichSingleProductById(id);
    if (!res) throw notFound('محصول یافت نشد');
    return apiResponse.success(reply, res);
  });

  fastify.post('/run', async (request, reply) => {
    const { jobType, includeOutOfStockDrafts } = parse(runPipelineBodySchema, request.body);
    const result = await withSeoPipelineLock(async () => {
      switch (jobType) {
        case 'full_pipeline':
          return runFullSeoPipeline('manual');
        case 'product_enrichment':
          return runProductEnrichmentJob('manual', { includeOutOfStockDrafts });
        case 'content_generation':
          return runContentGenerationJob('manual');
        case 'redirect_sync':
          return runRedirectSyncJob('manual');
        case 'indexnow_push':
          return runIndexNowPushJob('manual');
      }
    });
    if (result === null) {
      throw conflict('یک فرآیند سئو در حال اجرا است؛ لطفاً چند لحظه بعد دوباره تلاش کنید');
    }
    return apiResponse.success(reply, result);
  });

  fastify.get('/runs', async (_request, reply) => {
    const runs = await prisma.seoAutomationRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 25,
    });
    return apiResponse.success(reply, runs);
  });

  fastify.get('/redirects', async (request, reply) => {
    const q = parse(redirectsQuerySchema, request.query);
    const where = q.search
      ? {
          OR: [
            { sourcePath: { contains: q.search, mode: 'insensitive' as const } },
            { targetPath: { contains: q.search, mode: 'insensitive' as const } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      prisma.seoRedirect.findMany({
        where,
        orderBy: [{ hitCount: 'desc' }, { updatedAt: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      prisma.seoRedirect.count({ where }),
    ]);
    return apiResponse.paginated(reply, items, total, q.page, q.limit);
  });

  fastify.post('/redirects', async (request, reply) => {
    const input = parse(seoRedirectSchema, request.body);
    const ok = await upsertSeoRedirect(input);
    if (!ok) throw badRequest('مسیر مبدأ و مقصد نمی‌توانند یکسان یا صفحه اصلی باشند');
    const saved = await prisma.seoRedirect.findUnique({
      where: { sourcePath: normalizeRedirectPath(input.sourcePath) },
    });
    return apiResponse.success(reply, saved, 201);
  });

  fastify.delete('/redirects/:id', async (request, reply) => {
    const { id } = parse(idParamSchema, request.params);
    await prisma.seoRedirect.delete({ where: { id } });
    invalidateRedirectCache();
    return apiResponse.success(reply, { id });
  });
};
