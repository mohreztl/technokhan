import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { config } from '../config';
import { apiResponse, parse } from '../lib/validation';
import { resolveRedirectPath } from '../services/seo/redirect-guard';

const resolveQuerySchema = z.object({
  path: z.string().trim().min(1).max(400),
});

/** Public lightweight SEO endpoints (legacy/slug-change 301 lookup + IndexNow key verification). */
export const seoRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/redirects/resolve',
    { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { path } = parse(resolveQuerySchema, request.query);
      const hit = await resolveRedirectPath(path);
      reply.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return apiResponse.success(reply, hit);
    }
  );

  fastify.get(
    '/indexnow-key',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (_request, reply) => {
      reply.header('Cache-Control', 'public, max-age=3600');
      return apiResponse.success(reply, { key: config.seo.indexNowKey });
    }
  );
};
