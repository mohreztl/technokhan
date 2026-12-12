import type { NextRequest } from 'next/server';

const DEFAULT_INDEXNOW_KEY = '94034k8fhd2026technokhanindexnow';

/**
 * Serves the plain-text IndexNow ownership verification file (`/<INDEXNOW_KEY>.txt`)
 * rewritten by `next.config.js`.
 */
export async function GET(request: NextRequest) {
  const configuredKey = (process.env.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY).replace(/[^a-zA-Z0-9-]/g, '');
  const requestedKey = request.nextUrl.searchParams.get('key') ?? '';

  if (!configuredKey || requestedKey !== configuredKey) {
    return new Response('Not Found', { status: 404 });
  }

  return new Response(configuredKey, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
