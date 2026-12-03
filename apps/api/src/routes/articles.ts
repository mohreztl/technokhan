import { FastifyPluginAsync } from 'fastify';
import type { Article, ArticleCategory } from '@technokhan/shared';
import { findArticle, sortedArticles } from '@technokhan/shared';
import type { Article as DbArticle } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { cachedArticleRead } from '../lib/catalog-cache';
import { notFound } from '../lib/errors';
import { apiResponse, parse } from '../lib/validation';

const ARTICLE_CACHE_TTL_MS = 60_000;
const ARTICLE_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

const articleQuerySchema = z.object({
  category: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const articleParamsSchema = z.object({ slug: z.string().trim().min(1).max(160) });

const FALLBACK_CATEGORY: ArticleCategory = 'دانش فنی';

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Migrated WordPress posts render through the shared block-based Article type:
 * HTML becomes plain paragraphs (headings/lists flatten) so the existing
 * storefront components work unchanged. List feeds omit the full `body` array
 * to keep JSON and RSC payloads lean.
 */
function serializeArticle(row: DbArticle, includeBody = true): Article {
  const text = stripHtml(row.content);
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? text.slice(0, 160),
    category: (row.category as ArticleCategory) ?? FALLBACK_CATEGORY,
    cover: row.coverImage ?? '',
    publishedAt: row.publishedAt.toISOString(),
    author: { name: row.author ?? 'تحریریه', role: '' },
    readingMinutes: Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 180)),
    tags: row.tags,
    body: includeBody && text ? [{ kind: 'paragraph', text }] : [],
  };
}

/** Read-only magazine endpoints. DB articles (WordPress migration) first, bundled catalog as fallback. */
export const articleRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', async (request, reply) => {
    const query = parse(articleQuerySchema, request.query);
    const search = query.search?.toLocaleLowerCase('fa');

    let migrated: Article[] = [];
    try {
      migrated = await cachedArticleRead(`list:${query.category ?? 'all'}`, ARTICLE_CACHE_TTL_MS, async () => {
        const rows = await prisma.article.findMany({
          where: {
            isActive: true,
            ...(query.category ? { category: query.category } : {}),
          },
          orderBy: { publishedAt: 'desc' },
          take: 200,
        });
        return rows.map((row) => serializeArticle(row, false));
      });
    } catch {
      // DB unavailable — the bundled catalog below still answers the request
    }

    const bundled = sortedArticles().map((article) => ({ ...article, body: [] }));
    const merged = [...migrated, ...bundled]
      .filter((article) => !query.category || article.category === query.category)
      .filter((article) => !search || `${article.title} ${article.excerpt} ${article.tags.join(' ')}`.toLocaleLowerCase('fa').includes(search));

    reply.header('Cache-Control', ARTICLE_CACHE_CONTROL);
    return apiResponse.paginated(reply, merged.slice(0, query.limit), merged.length, 1, query.limit);
  });

  fastify.get('/:slug', async (request, reply) => {
    const { slug } = parse(articleParamsSchema, request.params);

    try {
      const row = await cachedArticleRead(`detail:${slug}`, ARTICLE_CACHE_TTL_MS, () =>
        prisma.article.findFirst({ where: { slug, isActive: true } })
      );
      if (row) {
        reply.header('Cache-Control', ARTICLE_CACHE_CONTROL);
        return apiResponse.success(reply, serializeArticle(row, true));
      }
    } catch {
      // fall through to the bundled catalog
    }

    const article = findArticle(slug);
    if (!article) throw notFound('مقاله یافت نشد');
    reply.header('Cache-Control', ARTICLE_CACHE_CONTROL);
    return apiResponse.success(reply, article);
  });
};
