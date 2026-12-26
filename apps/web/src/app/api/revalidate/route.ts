import crypto from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { clearRuntimeCatalogCache } from '@/lib/data/repository';

export const dynamic = 'force-dynamic';

const revalidateBodySchema = z.object({
  tags: z.array(z.string().trim().min(1).max(120)).max(50).optional().default([]),
  paths: z
    .array(z.string().trim().min(1).max(200).refine((p) => p.startsWith('/'), 'Invalid path'))
    .max(50)
    .optional()
    .default([]),
});

function expectedSecret(): string | null {
  if (process.env.REVALIDATE_SECRET) return process.env.REVALIDATE_SECRET;
  if (process.env.JWT_SECRET) {
    return crypto
      .createHash('sha256')
      .update(`tk-revalidate:${process.env.JWT_SECRET}`)
      .digest('hex')
      .slice(0, 32);
  }
  if (process.env.NODE_ENV === 'production') return null;
  return crypto
    .createHash('sha256')
    .update('tk-revalidate:technokhan-dev-secret')
    .digest('hex')
    .slice(0, 32);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * On-demand ISR cache invalidation endpoint called by Fastify admin mutations,
 * SEO automation pipelines, and the nightly Sepidar sync script.
 */
export async function POST(request: NextRequest) {
  const noStore = { 'Cache-Control': 'no-store, private' };
  const supplied = request.headers.get('x-revalidate-secret') ?? '';
  const secret = expectedSecret();

  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'Revalidation secret is not configured' },
      { status: 503, headers: noStore }
    );
  }

  if (!supplied || !safeEqual(supplied, secret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401, headers: noStore });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = revalidateBodySchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Invalid revalidation payload' },
      { status: 400, headers: noStore }
    );
  }

  const { tags, paths } = parsed.data;
  clearRuntimeCatalogCache();
  for (const tag of tags) {
    revalidateTag(tag, 'max');
  }
  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json(
    {
      ok: true,
      tags,
      paths,
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: noStore }
  );
}
