import { config } from '../../config';
import { logger } from '../../lib/logger';

export interface RevalidateResult {
  ok: boolean;
  status?: number;
  revalidatedTags?: string[];
  revalidatedPaths?: string[];
  error?: string;
}

export interface IndexNowResult {
  submitted: number;
  accepted: boolean;
  status?: number;
  skippedReason?: string;
  error?: string;
}

export interface WebSubPingResult {
  accepted: boolean;
  status?: number;
  skippedReason?: string;
  error?: string;
}

/**
 * Notifies Google's W3C WebSub / PubSubHubbub hub (`pubsubhubbub.appspot.com`)
 * whenever new magazine guides or articles are published on `/blog/rss.xml`.
 */
export async function pingWebSubHub(feedPath = '/blog/rss.xml'): Promise<WebSubPingResult> {
  const siteUrl = config.seo.siteUrl;
  let host = '';
  try {
    host = new URL(siteUrl).hostname;
  } catch {
    return { accepted: false, skippedReason: 'Invalid SITE_URL' };
  }

  if (!config.isProduction || host === 'localhost' || host === '127.0.0.1') {
    return {
      accepted: false,
      skippedReason: `Skipped external WebSub ping in non-production host (${host})`,
    };
  }

  const feedUrl = `${siteUrl}${feedPath.startsWith('/') ? feedPath : `/${feedPath}`}`;
  try {
    const body = new URLSearchParams({
      'hub.mode': 'publish',
      'hub.url': feedUrl,
    });
    const response = await fetch('https://pubsubhubbub.appspot.com/', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(8_000),
    });
    const accepted = response.status >= 200 && response.status < 300;
    if (!accepted) {
      return { accepted: false, status: response.status, error: `HTTP ${response.status}` };
    }
    logger.info({ feedUrl, status: response.status }, 'WebSub RSS hub notified');
    return { accepted: true, status: response.status };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ err: message, feedUrl }, 'WebSub RSS hub ping failed');
    return { accepted: false, error: message };
  }
}

/**
 * Triggers Next.js On-Demand ISR cache invalidation (`/api/revalidate`) on the web container.
 */
export async function revalidateStorefront(payload: {
  tags?: string[];
  paths?: string[];
}): Promise<RevalidateResult> {
  const url = `${config.seo.internalWebUrl}/api/revalidate`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-secret': config.seo.revalidateSecret,
      },
      body: JSON.stringify({
        tags: payload.tags ?? ['products', 'categories', 'brands', 'articles'],
        paths: payload.paths ?? ['/', '/shop', '/blog', '/sitemap.xml'],
      }),
      signal: AbortSignal.timeout(6_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      logger.warn({ status: response.status, text }, 'Storefront ISR revalidation returned non-200');
      return { ok: false, status: response.status, error: text || `HTTP ${response.status}` };
    }
    const json = (await response.json().catch(() => ({}))) as {
      tags?: string[];
      paths?: string[];
    };
    return {
      ok: true,
      status: response.status,
      revalidatedTags: json.tags ?? payload.tags,
      revalidatedPaths: json.paths ?? payload.paths,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ err: message, url }, 'Storefront ISR revalidation unreachable');
    return { ok: false, error: message };
  }
}

/**
 * Pushes canonical URLs to IndexNow (`api.indexnow.org`) for instant discovery
 * across IndexNow-participating search engines (Bing, Yandex, Seznam, Naver, Yep).
 */
export async function submitUrlsToIndexNow(pathsOrUrls: string[]): Promise<IndexNowResult> {
  const key = config.seo.indexNowKey;
  const siteUrl = config.seo.siteUrl;

  if (!key || key.length < 8) {
    return { submitted: 0, accepted: false, skippedReason: 'INDEXNOW_KEY not configured' };
  }

  let host = '';
  try {
    host = new URL(siteUrl).hostname;
  } catch {
    return { submitted: 0, accepted: false, skippedReason: 'Invalid SITE_URL' };
  }

  if (!config.isProduction || host === 'localhost' || host === '127.0.0.1') {
    return {
      submitted: pathsOrUrls.length,
      accepted: false,
      skippedReason: `Skipped external IndexNow call in non-production host (${host})`,
    };
  }

  const uniqueUrls = [
    ...new Set(
      pathsOrUrls
        .filter(Boolean)
        .map((item) => {
          const raw = /^https?:\/\//i.test(item)
            ? item
            : `${siteUrl}${item.startsWith('/') ? item : `/${item}`}`;
          try {
            return new URL(raw).toString();
          } catch {
            return null;
          }
        })
        .filter((u): u is string => Boolean(u && u.startsWith(`${siteUrl}/`) || u === siteUrl))
    ),
  ].slice(0, 10_000);

  if (uniqueUrls.length === 0) {
    return { submitted: 0, accepted: true };
  }

  const keyLocation = `${siteUrl}/${key}.txt`;

  try {
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: uniqueUrls,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    // IndexNow returns 200 OK or 202 Accepted on success
    const accepted = response.status === 200 || response.status === 202;
    if (!accepted) {
      const text = await response.text().catch(() => '');
      logger.warn({ status: response.status, text }, 'IndexNow rejected URL batch');
      return { submitted: uniqueUrls.length, accepted: false, status: response.status, error: text };
    }

    logger.info({ count: uniqueUrls.length, status: response.status }, 'IndexNow URL batch accepted');
    return { submitted: uniqueUrls.length, accepted: true, status: response.status };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ err: message }, 'IndexNow request failed');
    return { submitted: uniqueUrls.length, accepted: false, error: message };
  }
}
