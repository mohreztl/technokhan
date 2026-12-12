#!/usr/bin/env node
/**
 * TechnoKhan Live Technical SEO, Schema, Feed & TTFB Auditor
 * Usage:
 *   node scripts/seo-audit.mjs
 *   node scripts/seo-audit.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_URL = (process.env.SITE_URL ?? 'https://technokhan.com').replace(/\/$/, '');
const WWW_URL = SITE_URL.replace('https://', 'https://www.');
const INDEXNOW_KEY = '94034k8fhd2026technokhanindexnow';
const EXPECTED_GA4_ID = 'G-94034K8FHD';
const JSON_ONLY = process.argv.includes('--json');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

async function timedFetch(url, options = {}) {
  const started = performance.now();
  const res = await fetch(url, {
    redirect: options.redirect ?? 'follow',
    headers: {
      'User-Agent': 'TechnoKhan-SEO-Auditor/1.0 (+https://technokhan.com)',
      ...(options.headers ?? {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const ttfbMs = Math.round(performance.now() - started);
  const body = options.skipBody ? '' : await res.text();
  return {
    url,
    status: res.status,
    location: res.headers.get('location'),
    contentType: res.headers.get('content-type') ?? '',
    ttfbMs,
    body,
  };
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function extractJsonLdTypes(html) {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const types = new Set();
  let hasShippingDetails = false;
  let hasReturnPolicy = false;
  let hasAdditionalProperty = false;
  for (const [, raw] of scripts) {
    try {
      const parsed = JSON.parse(raw);
      const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (typeof node['@type'] === 'string') types.add(node['@type']);
        if (Array.isArray(node['@type'])) node['@type'].forEach((t) => types.add(String(t)));
        if (node.shippingDetails) hasShippingDetails = true;
        if (node.hasMerchantReturnPolicy) hasReturnPolicy = true;
        if (Array.isArray(node.additionalProperty) && node.additionalProperty.length > 0) {
          hasAdditionalProperty = true;
        }
        Object.values(node).forEach(visit);
      };
      visit(parsed);
    } catch {
      // ignore malformed block
    }
  }
  return {
    types: [...types],
    hasShippingDetails,
    hasReturnPolicy,
    hasAdditionalProperty,
  };
}

async function detectBundleGa4(homepageHtml) {
  if (homepageHtml.includes(EXPECTED_GA4_ID)) return true;
  const chunks = [...homepageHtml.matchAll(/\/_next\/static\/chunks\/[^"'\s>]+\.js/g)].map((m) => m[0]);
  for (const chunkPath of [...new Set(chunks)].slice(0, 20)) {
    try {
      const js = await (await fetch(`${SITE_URL}${chunkPath}`, { signal: AbortSignal.timeout(8000) })).text();
      if (js.includes(EXPECTED_GA4_ID)) return true;
    } catch {
      // ignore chunk fetch error
    }
  }
  return false;
}

async function inspectHtmlPage(label, pageUrl, bundleHasGa4 = false) {
  const res = await timedFetch(pageUrl);
  const title = extractTag(res.body, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDescription =
    extractTag(res.body, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    extractTag(res.body, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  const canonical =
    extractTag(res.body, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ??
    extractTag(res.body, /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  const ogImage =
    extractTag(res.body, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
    extractTag(res.body, /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const hasGa4 = bundleHasGa4 || res.body.includes(EXPECTED_GA4_ID);
  const hasVazirmatn =
    /\/_next\/static\/media\/[^"']+\.(?:ttf|woff2)/i.test(res.body) ||
    /--font-vazirmatn/i.test(res.body) ||
    /vazirmatn/i.test(res.body);
  const schema = extractJsonLdTypes(res.body);

  return {
    label,
    url: pageUrl,
    status: res.status,
    ttfbMs: res.ttfbMs,
    titleLength: title ? title.length : 0,
    metaDescriptionLength: metaDescription ? metaDescription.length : 0,
    hasCanonical: Boolean(canonical),
    canonical,
    hasOgImage: Boolean(ogImage),
    hasGa4,
    hasVazirmatn,
    body: label === 'Homepage' ? res.body : undefined,
    jsonLdTypes: schema.types,
    hasShippingDetails: schema.hasShippingDetails,
    hasReturnPolicy: schema.hasReturnPolicy,
    hasAdditionalProperty: schema.hasAdditionalProperty,
  };
}

async function main() {
  const checks = [];
  const warnings = [];
  const errors = [];

  // 1. Canonical www -> apex 301, legacy WP root post 308/301, legacy WC /product-category/*, raw Sepidar Arabic category -> Latin slug
  const [wwwRes, legacyPostRes, legacyWcCatRes, rawSepidarCatRes] = await Promise.all([
    timedFetch(`${WWW_URL}/shop`, { redirect: 'manual', skipBody: true }),
    timedFetch(`${SITE_URL}/which-is-the-best-power-bank`, { redirect: 'manual', skipBody: true }),
    timedFetch(`${SITE_URL}/product-category/chargers`, { redirect: 'manual', skipBody: true }),
    timedFetch(`${SITE_URL}/category/%D9%81%D9%84%D8%B4%2032%20%DA%AF%D9%8A%DA%AF`, {
      redirect: 'manual',
      skipBody: true,
    }),
  ]);

  checks.push({
    name: 'www -> apex 301',
    status: wwwRes.status,
    location: wwwRes.location,
    ok: [301, 308].includes(wwwRes.status),
  });
  checks.push({
    name: 'Legacy WordPress root post -> /blog/<slug>',
    status: legacyPostRes.status,
    location: legacyPostRes.location,
    ok: [301, 308].includes(legacyPostRes.status) && (legacyPostRes.location ?? '').includes('/blog/'),
  });
  checks.push({
    name: 'Legacy WooCommerce /product-category/* -> /category/*',
    status: legacyWcCatRes.status,
    location: legacyWcCatRes.location,
    ok: [301, 308].includes(legacyWcCatRes.status),
  });
  checks.push({
    name: 'Raw Sepidar Arabic category -> canonical Latin slug',
    status: rawSepidarCatRes.status,
    location: rawSepidarCatRes.location,
    ok: [301, 308].includes(rawSepidarCatRes.status) && (rawSepidarCatRes.location ?? '').includes('flash-memory'),
  });

  for (const c of checks) {
    if (!c.ok) warnings.push(`Redirect check failed: ${c.name} (HTTP ${c.status})`);
  }

  // 2. robots.txt & IndexNow key
  const [robotsRes, indexNowRes] = await Promise.all([
    timedFetch(`${SITE_URL}/robots.txt`),
    timedFetch(`${SITE_URL}/${INDEXNOW_KEY}.txt`),
  ]);

  const robotsBlocksQueryStrings = /^Disallow:\s*\/\*?\?\*\s*$/im.test(robotsRes.body);
  if (robotsBlocksQueryStrings) {
    errors.push('robots.txt blocks query strings (/*?*)');
  }
  if (indexNowRes.status !== 200 || indexNowRes.body.trim() !== INDEXNOW_KEY) {
    warnings.push(`IndexNow key file returned HTTP ${indexNowRes.status}`);
  }

  // 3. Sitemaps
  const [sitemapXml, sitemapIndex] = await Promise.all([
    timedFetch(`${SITE_URL}/sitemap.xml`),
    timedFetch(`${SITE_URL}/sitemap_index.xml`),
  ]);

  const allLocs = [...sitemapXml.body.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
  const categoryUrls = allLocs.filter((u) => u.includes('/category/'));
  const brandUrls = allLocs.filter((u) => u.includes('/brand/'));
  const productUrls = allLocs.filter((u) => u.includes('/product/'));
  const blogUrls = allLocs.filter((u) => u.includes('/blog/'));
  const percentEncodedCategories = categoryUrls.filter((u) => /\/category\/%[0-9A-F]{2}/i.test(u));

  if (percentEncodedCategories.length > 0) {
    warnings.push(`Found ${percentEncodedCategories.length} percent-encoded non-Latin category URLs in sitemap.xml`);
  }

  const sitemapsSummary = {
    sitemapXml: {
      status: sitemapXml.status,
      urls: allLocs.length,
      categories: categoryUrls.length,
      brands: brandUrls.length,
      products: productUrls.length,
      posts: blogUrls.length,
      percentEncodedCategories: percentEncodedCategories.length,
      ttfbMs: sitemapXml.ttfbMs,
    },
    sitemapIndex: {
      status: sitemapIndex.status,
      sitemaps: (sitemapIndex.body.match(/<loc>/g) ?? []).length,
      ttfbMs: sitemapIndex.ttfbMs,
    },
  };

  const sampleCategoryUrl = categoryUrls[0] ?? `${SITE_URL}/category/cables-chargers`;
  const sampleBrandUrl = brandUrls[0] ?? `${SITE_URL}/brand/samsung`;
  const sampleProductUrl = productUrls[0] ?? `${SITE_URL}/shop`;
  const samplePostUrl =
    blogUrls.find((u) => u.includes('buying-guide-')) ?? blogUrls[0] ?? `${SITE_URL}/blog`;

  // 4. Marketplace & Editorial Feeds (Torob, Emalls, Google Merchant, Blog RSS)
  const [torobRes, emallsRes, merchantRes, rssRes] = await Promise.all([
    timedFetch(`${SITE_URL}/torob.xml`),
    timedFetch(`${SITE_URL}/emalls.xml`),
    timedFetch(`${SITE_URL}/merchant-feed.xml`),
    timedFetch(`${SITE_URL}/blog/rss.xml`),
  ]);

  const torobCount = (torobRes.body.match(/<product>/g) ?? []).length;
  const emallsCount = (emallsRes.body.match(/<item>/g) ?? []).length;
  const merchantCount = (merchantRes.body.match(/<item>/g) ?? []).length;
  const rssCount = (rssRes.body.match(/<item>/g) ?? []).length;

  if (torobRes.status !== 200 || torobCount === 0) errors.push('Torob XML feed failed or empty');
  if (emallsRes.status !== 200 || emallsCount === 0) errors.push('Emalls XML feed failed or empty');
  if (merchantRes.status !== 200 || merchantCount === 0) errors.push('Google Merchant XML feed failed or empty');
  if (rssRes.status !== 200 || rssCount === 0) warnings.push('Blog RSS feed failed or empty');

  // 5. Key Money Pages HTML, Font, GA4 & Schema Audit
  const homepageInitial = await inspectHtmlPage('Homepage', `${SITE_URL}/`, false);
  const bundleHasGa4 = await detectBundleGa4(homepageInitial.body ?? '');
  homepageInitial.hasGa4 = bundleHasGa4 || homepageInitial.hasGa4;
  delete homepageInitial.body;

  const otherPages = await Promise.all([
    inspectHtmlPage('Sample Category', sampleCategoryUrl, bundleHasGa4),
    inspectHtmlPage('Sample Brand', sampleBrandUrl, bundleHasGa4),
    inspectHtmlPage('Sample Product', sampleProductUrl, bundleHasGa4),
    inspectHtmlPage('Sample Blog Post', samplePostUrl, bundleHasGa4),
  ]);
  const pageAudits = [homepageInitial, ...otherPages];

  for (const p of pageAudits) {
    if (p.status !== 200) errors.push(`${p.label} (${p.url}) returned HTTP ${p.status}`);
    if (!p.titleLength) warnings.push(`${p.label} missing <title>`);
    if (!p.metaDescriptionLength) warnings.push(`${p.label} missing meta description`);
    if (!p.hasCanonical) warnings.push(`${p.label} missing canonical link`);
    if (!p.hasGa4) warnings.push(`${p.label} missing GA4 (${EXPECTED_GA4_ID})`);
  }

  const productAudit = pageAudits.find((p) => p.label === 'Sample Product');
  if (productAudit && (!productAudit.hasShippingDetails || !productAudit.hasReturnPolicy)) {
    warnings.push('Sample Product JSON-LD missing Merchant shippingDetails or hasMerchantReturnPolicy');
  }

  let score = 100 - errors.length * 15 - warnings.length * 4;
  score = Math.max(0, Math.min(100, score));

  const report = {
    auditedAt: new Date().toISOString(),
    siteUrl: SITE_URL,
    score,
    redirects: checks,
    robots: {
      status: robotsRes.status,
      blocksQueryStrings: robotsBlocksQueryStrings,
      hasSitemapDirective: /Sitemap:/i.test(robotsRes.body),
    },
    indexNow: {
      status: indexNowRes.status,
      validKey: indexNowRes.body.trim() === INDEXNOW_KEY,
    },
    sitemaps: sitemapsSummary,
    feeds: {
      torob: { status: torobRes.status, totalProducts: torobCount, ttfbMs: torobRes.ttfbMs },
      emalls: { status: emallsRes.status, totalProducts: emallsCount, ttfbMs: emallsRes.ttfbMs },
      googleMerchant: { status: merchantRes.status, itemsCount: merchantCount, ttfbMs: merchantRes.ttfbMs },
      blogRss: { status: rssRes.status, itemsCount: rssCount, ttfbMs: rssRes.ttfbMs },
    },
    pages: pageAudits,
    errors,
    warnings,
  };

  if (JSON_ONLY) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const tehranDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const outDir = path.join(ROOT_DIR, 'seo-reports', 'technical');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${tehranDate}.md`);

  const md = [
    `# گزارش ممیزی سئو تکنیکال تکنو خان — ${tehranDate}`,
    '',
    `- **دامنه هدف**: ${SITE_URL}`,
    `- **امتیاز سلامت سئو تکنیکال**: **${report.score} / 100**`,
    `- **شناسه Google Analytics 4**: \`${EXPECTED_GA4_ID}\``,
    `- **زمان اجرا**: \`${report.auditedAt}\``,
    '',
    '## ۱. وضعیت تغییرمسیرها (301/308 Redirects) و Robots / IndexNow',
    '',
    '| بررسی | وضعیت HTTP | مقصد / نتیجه | تایید |',
    '|---|---:|---|:---:|',
    ...report.redirects.map(
      (r) => `| ${r.name} | \`${r.status}\` | \`${r.location ?? '-'}\` | ${r.ok ? 'OK' : 'WARN'} |`
    ),
    `| \`robots.txt\` (بدون انسداد Query String) | \`${report.robots.status}\` | \`blocksQuery=${report.robots.blocksQueryStrings}\` | ${!report.robots.blocksQueryStrings ? 'OK' : 'FAIL'} |`,
    `| کلید IndexNow (\`/${INDEXNOW_KEY}.txt\`) | \`${report.indexNow.status}\` | \`validKey=${report.indexNow.validKey}\` | ${report.indexNow.validKey ? 'OK' : 'WARN'} |`,
    '',
    '## ۲. وضعیت نقشه‌های سایت (XML Sitemaps)',
    '',
    '| نقشه سایت / بخش | وضعیت HTTP | تعداد URL | TTFB (ms) |',
    '|---|---:|---:|---:|',
    `| \`/sitemap.xml\` (کل) | \`${sitemapsSummary.sitemapXml.status}\` | ${sitemapsSummary.sitemapXml.urls} | ${sitemapsSummary.sitemapXml.ttfbMs} |`,
    `| ↳ دسته‌بندی‌های استاندارد (\`/category/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.categories} | - |`,
    `| ↳ برندها (\`/brand/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.brands} | - |`,
    `| ↳ محصولات فعال (\`/product/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.products} | - |`,
    `| ↳ مقالات و راهنماهای خرید (\`/blog/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.posts} | - |`,
    `| \`/sitemap_index.xml\` | \`${sitemapsSummary.sitemapIndex.status}\` | ${sitemapsSummary.sitemapIndex.sitemaps} | ${sitemapsSummary.sitemapIndex.ttfbMs} |`,
    '',
    '## ۳. وضعیت فیدهای زنده مارکت‌پلیس‌ها و خبرخوان مجله',
    '',
    '| فید | وضعیت HTTP | تعداد آیتم‌های فعال | TTFB (ms) |',
    '|---|---:|---:|---:|',
    `| ترب (\`/torob.xml\`) | \`${report.feeds.torob.status}\` | ${report.feeds.torob.totalProducts} | ${report.feeds.torob.ttfbMs} |`,
    `| ایمالز (\`/emalls.xml\`) | \`${report.feeds.emalls.status}\` | ${report.feeds.emalls.totalProducts} | ${report.feeds.emalls.ttfbMs} |`,
    `| گوگل مرچنت (\`/merchant-feed.xml\`) | \`${report.feeds.googleMerchant.status}\` | ${report.feeds.googleMerchant.itemsCount} | ${report.feeds.googleMerchant.ttfbMs} |`,
    `| خبرخوان مجله (\`/blog/rss.xml\`) | \`${report.feeds.blogRss.status}\` | ${report.feeds.blogRss.itemsCount} | ${report.feeds.blogRss.ttfbMs} |`,
    '',
    '## ۴. بررسی صفحات کلیدی، اسکیماهای JSON-LD، فونت Vazirmatn و GA4',
    '',
    '| صفحه | HTTP | TTFB (ms) | طول Title | طول Meta Desc | Canonical | GA4 | Vazirmatn | اسکیماهای JSON-LD |',
    '|---|---:|---:|---:|---:|:---:|:---:|:---:|---|',
    ...report.pages.map(
      (p) =>
        `| [${p.label}](${p.url}) | \`${p.status}\` | ${p.ttfbMs} | ${p.titleLength} | ${p.metaDescriptionLength} | ${p.hasCanonical ? 'OK' : 'MISS'} | ${p.hasGa4 ? 'OK' : 'MISS'} | ${p.hasVazirmatn ? 'OK' : 'MISS'} | \`${p.jsonLdTypes.join(', ')}\` |`
    ),
    '',
    '## ۵. خطاها و هشدارها',
    '',
    report.errors.length === 0 && report.warnings.length === 0
      ? '- هیچ خطا یا هشدار بحرانی مشاهده نشد؛ تمام شاخص‌های تکنیکال در وضعیت ایده‌آل قرار دارند.'
      : [...report.errors.map((e) => `- **خطا**: ${e}`), ...report.warnings.map((w) => `- **هشدار**: ${w}`)].join('\n'),
    '',
  ].join('\n');

  fs.writeFileSync(outPath, md, 'utf8');
  console.log(`SEO audit completed: score=${report.score}/100 -> ${outPath}`);
}

main().catch((err) => {
  console.error('SEO audit failed:', err);
  process.exit(1);
});
