#!/usr/bin/env node
/**
 * TechnoKhan Legitimate Free Search Indexing & Feed Syndication Runner
 * - Pulls all canonical URLs from https://technokhan.com/sitemap.xml
 * - Verifies IndexNow key file (/94034k8fhd2026technokhanindexnow.txt)
 * - Submits all canonical URLs via official IndexNow API (Bing, Yandex, Seznam, Naver, Yep, DuckDuckGo)
 * - Notifies Google W3C WebSub / PubSubHubbub hub (pubsubhubbub.appspot.com) for /blog/rss.xml & /merchant-feed.xml
 * - Logs verified HTTP responses to seo-reports/offpage/syndication-log.json
 *
 * Usage:
 *   node scripts/seo-syndicate.mjs
 *   node scripts/seo-syndicate.mjs --dry-run
 *   node scripts/seo-syndicate.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_URL = (process.env.SITE_URL ?? 'https://technokhan.com').replace(/\/$/, '');
const HOST = new URL(SITE_URL).hostname;
const INDEXNOW_KEY = process.env.INDEXNOW_KEY ?? '94034k8fhd2026technokhanindexnow';
const DRY_RUN = process.argv.includes('--dry-run');
const JSON_ONLY = process.argv.includes('--json');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

async function main() {
  const startedAt = new Date().toISOString();

  // 1. Verify IndexNow key file on live origin
  const keyLocation = `${SITE_URL}/${INDEXNOW_KEY}.txt`;
  const keyRes = await fetch(keyLocation, { signal: AbortSignal.timeout(10000) });
  const keyBody = (await keyRes.text()).trim();
  const keyValid = keyRes.status === 200 && keyBody === INDEXNOW_KEY;

  if (!keyValid) {
    throw new Error(`IndexNow key verification failed at ${keyLocation} (HTTP ${keyRes.status})`);
  }

  // 2. Fetch canonical URLs from live /sitemap.xml
  const sitemapRes = await fetch(`${SITE_URL}/sitemap.xml`, { signal: AbortSignal.timeout(15000) });
  if (!sitemapRes.ok) {
    throw new Error(`Failed to fetch ${SITE_URL}/sitemap.xml (HTTP ${sitemapRes.status})`);
  }
  const sitemapXml = await sitemapRes.text();
  const urls = [
    ...new Set(
      [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/gi)]
        .map((m) => m[1].trim())
        .filter((u) => u.startsWith(SITE_URL))
    ),
  ];

  const breakdown = {
    total: urls.length,
    categories: urls.filter((u) => u.includes('/category/')).length,
    brands: urls.filter((u) => u.includes('/brand/')).length,
    products: urls.filter((u) => u.includes('/product/')).length,
    blogPosts: urls.filter((u) => u.includes('/blog/')).length,
    staticPages: urls.filter(
      (u) => !u.includes('/category/') && !u.includes('/brand/') && !u.includes('/product/') && !u.includes('/blog/')
    ).length,
  };

  const results = {
    executedAt: startedAt,
    dryRun: DRY_RUN,
    siteUrl: SITE_URL,
    keyValid,
    urlBreakdown: breakdown,
    indexNowEndpoints: [],
    webSubPings: [],
  };

  if (!DRY_RUN) {
    // 3. Submit full canonical URL batch to official IndexNow endpoints
    const indexNowTargets = [
      { name: 'IndexNow Global Router (Bing / DuckDuckGo / Yep / Seznam / Naver)', endpoint: 'https://api.indexnow.org/indexnow' },
      { name: 'Yandex IndexNow Endpoint', endpoint: 'https://yandex.com/indexnow' },
    ];

    for (const target of indexNowTargets) {
      try {
        const res = await fetch(target.endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            host: HOST,
            key: INDEXNOW_KEY,
            keyLocation,
            urlList: urls,
          }),
          signal: AbortSignal.timeout(15000),
        });
        results.indexNowEndpoints.push({
          name: target.name,
          endpoint: target.endpoint,
          status: res.status,
          accepted: res.status === 200 || res.status === 202,
          urlsSubmitted: urls.length,
        });
      } catch (err) {
        results.indexNowEndpoints.push({
          name: target.name,
          endpoint: target.endpoint,
          status: 0,
          accepted: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // 4. Notify Google W3C WebSub / PubSubHubbub Hub for RSS & Merchant RSS feeds
    const feedsToPing = [`${SITE_URL}/blog/rss.xml`, `${SITE_URL}/merchant-feed.xml`];
    for (const feedUrl of feedsToPing) {
      try {
        const form = new URLSearchParams({
          'hub.mode': 'publish',
          'hub.url': feedUrl,
        });
        const res = await fetch('https://pubsubhubbub.appspot.com/', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
          signal: AbortSignal.timeout(10000),
        });
        results.webSubPings.push({
          hub: 'https://pubsubhubbub.appspot.com/',
          feedUrl,
          status: res.status,
          accepted: res.status >= 200 && res.status < 300,
        });
      } catch (err) {
        results.webSubPings.push({
          hub: 'https://pubsubhubbub.appspot.com/',
          feedUrl,
          status: 0,
          accepted: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  const outDir = path.join(ROOT_DIR, 'seo-reports', 'offpage');
  fs.mkdirSync(outDir, { recursive: true });
  const logPath = path.join(outDir, 'syndication-log.json');
  fs.writeFileSync(logPath, JSON.stringify(results, null, 2), 'utf8');

  if (JSON_ONLY) {
    console.log(JSON.stringify(results, null, 2));
    return;
  }

  console.log(
    `Syndication completed (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}): ${urls.length} canonical URLs processed -> ${logPath}`
  );
  for (const item of results.indexNowEndpoints) {
    console.log(`  [IndexNow] ${item.name}: HTTP ${item.status} (accepted=${item.accepted})`);
  }
  for (const ping of results.webSubPings) {
    console.log(`  [WebSub] ${ping.feedUrl}: HTTP ${ping.status} (accepted=${ping.accepted})`);
  }
}

main().catch((err) => {
  console.error('SEO syndication failed:', err);
  process.exit(1);
});
