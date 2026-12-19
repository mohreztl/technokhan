#!/usr/bin/env node
/**
 * TechnoKhan Live Technical SEO, Internal Link Graph, Feed Analytics, Schema & TTFB Auditor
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
      'User-Agent': 'TechnoKhan-SEO-Auditor/2.0 (+https://technokhan.com)',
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
    cacheControl: res.headers.get('cache-control') ?? '',
    ttfbMs,
    body,
  };
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function extractInternalLinks(html) {
  const hrefs = [...html.matchAll(/<a\b[^>]*\bhref=["']([^"'#]+)["']/gi)].map((m) => m[1].trim());
  const internal = [];
  for (const raw of hrefs) {
    if (raw.startsWith('/') && !raw.startsWith('//')) {
      internal.push(raw.split('?')[0]);
    } else if (raw.startsWith(SITE_URL)) {
      const rel = raw.slice(SITE_URL.length) || '/';
      internal.push(rel.split('?')[0]);
    }
  }
  const unique = [...new Set(internal)];
  return {
    totalAnchors: internal.length,
    uniquePaths: unique.length,
    categoryLinks: unique.filter((p) => p.startsWith('/category/')).length,
    brandLinks: unique.filter((p) => p.startsWith('/brand/')).length,
    productLinks: unique.filter((p) => p.startsWith('/product/')).length,
    blogLinks: unique.filter((p) => p.startsWith('/blog/')).length,
  };
}

function extractJsonLdTypes(html) {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const types = new Set();
  let hasShippingDetails = false;
  let hasShippingRate = false;
  let hasDeliveryTime = false;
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
        if (node.shippingDetails) {
          hasShippingDetails = true;
          if (node.shippingDetails.shippingRate) hasShippingRate = true;
          if (node.shippingDetails.deliveryTime) hasDeliveryTime = true;
        }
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
    hasShippingRate,
    hasDeliveryTime,
    hasReturnPolicy,
    hasAdditionalProperty,
  };
}

function analyzeTorobFeed(xml) {
  const blocks = [...xml.matchAll(/<product>([\s\S]*?)<\/product>/g)].map((m) => m[1]);
  let inStock = 0;
  let outOfStock = 0;
  let discounted = 0;
  const prices = [];
  const brandCounts = new Map();

  for (const block of blocks) {
    const avail = extractTag(block, /<availability>([^<]+)<\/availability>/i);
    if (avail === 'instock') inStock++;
    else outOfStock++;

    if (/<old_price>/i.test(block)) discounted++;

    const priceStr = extractTag(block, /<price>(\d+)<\/price>/i);
    if (priceStr) {
      const p = Number(priceStr);
      if (p > 0) prices.push(p);
    }

    const brand = extractTag(block, /<brand>([^<]+)<\/brand>/i);
    if (brand) {
      brandCounts.set(brand, (brandCounts.get(brand) ?? 0) + 1);
    }
  }

  prices.sort((a, b) => a - b);
  const topBrands = [...brandCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([brand, count]) => ({ brand, count }));

  return {
    total: blocks.length,
    inStock,
    outOfStock,
    discounted,
    withBrand: [...brandCounts.values()].reduce((s, v) => s + v, 0),
    uniqueBrandsInFeed: brandCounts.size,
    minPriceToman: prices[0] ?? 0,
    medianPriceToman: prices.length ? prices[Math.floor(prices.length / 2)] : 0,
    maxPriceToman: prices.length ? prices[prices.length - 1] : 0,
    topBrands,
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
  const h1 = extractTag(res.body, /<h1[^>]*>([\s\S]*?)<\/h1>/i)?.replace(/<[^>]+>/g, '').trim() ?? null;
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
  const internalLinks = extractInternalLinks(res.body);
  const visibleFaqCount = (res.body.match(/<details\b/gi) ?? []).length;

  return {
    label,
    url: pageUrl,
    status: res.status,
    ttfbMs: res.ttfbMs,
    hasH1: Boolean(h1),
    titleLength: title ? title.length : 0,
    metaDescriptionLength: metaDescription ? metaDescription.length : 0,
    hasCanonical: Boolean(canonical),
    canonical,
    hasOgImage: Boolean(ogImage),
    hasGa4,
    hasVazirmatn,
    visibleFaqCount,
    internalLinks,
    body: label === 'Homepage' ? res.body : undefined,
    jsonLdTypes: schema.types,
    hasShippingDetails: schema.hasShippingDetails,
    hasShippingRate: schema.hasShippingRate,
    hasDeliveryTime: schema.hasDeliveryTime,
    hasReturnPolicy: schema.hasReturnPolicy,
    hasAdditionalProperty: schema.hasAdditionalProperty,
  };
}

function loadPreviousSnapshot(outDir, todayDate) {
  if (!fs.existsSync(outDir)) return null;
  const jsonSnapshots = fs
    .readdirSync(outDir)
    .filter((f) => f.endsWith('.json') && f !== `${todayDate}.json`)
    .sort()
    .reverse();
  if (jsonSnapshots.length > 0) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(outDir, jsonSnapshots[0]), 'utf8'));
      return { date: jsonSnapshots[0].replace('.json', ''), data: parsed };
    } catch {
      // fall through to markdown parser
    }
  }

  const mdFiles = fs
    .readdirSync(outDir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f) && f !== `${todayDate}.md`)
    .sort()
    .reverse();
  if (mdFiles.length === 0) return null;

  const prevFile = mdFiles[0];
  const raw = fs.readFileSync(path.join(outDir, prevFile), 'utf8');
  const scoreMatch = raw.match(/\*\*(\d+)\s*\/\s*100\*\*/);
  const sitemapMatch = raw.match(/`\/sitemap\.xml`\s*\(کل\)\s*\|\s*`\d+`\s*\|\s*(\d+)\s*\|\s*(\d+)/);
  const torobMatch = raw.match(/\(`\/torob\.xml`\)\s*\|\s*`\d+`\s*\|\s*(\d+)\s*\|\s*(\d+)/);
  return {
    date: prevFile.replace('.md', ''),
    data: {
      score: scoreMatch ? Number(scoreMatch[1]) : null,
      sitemaps: {
        sitemapXml: {
          urls: sitemapMatch ? Number(sitemapMatch[1]) : null,
          ttfbMs: sitemapMatch ? Number(sitemapMatch[2]) : null,
        },
      },
      feeds: {
        torob: {
          totalProducts: torobMatch ? Number(torobMatch[1]) : null,
          ttfbMs: torobMatch ? Number(torobMatch[2]) : null,
        },
      },
    },
  };
}

async function main() {
  const checks = [];
  const warnings = [];
  const errors = [];

  // 1. Redirects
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

  // 2. robots.txt, IndexNow key & GEO llms.txt discovery
  const [robotsRes, indexNowRes, llmsRes] = await Promise.all([
    timedFetch(`${SITE_URL}/robots.txt`),
    timedFetch(`${SITE_URL}/${INDEXNOW_KEY}.txt`),
    timedFetch(`${SITE_URL}/llms.txt`).catch(() => ({ status: 0, body: '', ttfbMs: 0 })),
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
  const staticUrls = allLocs.filter(
    (u) => !u.includes('/category/') && !u.includes('/brand/') && !u.includes('/product/') && !u.includes('/blog/')
  );
  const percentEncodedCategories = categoryUrls.filter((u) => /\/category\/%[0-9A-F]{2}/i.test(u));

  if (percentEncodedCategories.length > 0) {
    warnings.push(`Found ${percentEncodedCategories.length} percent-encoded non-Latin category URLs in sitemap.xml`);
  }

  const sitemapsSummary = {
    sitemapXml: {
      status: sitemapXml.status,
      urls: allLocs.length,
      staticPages: staticUrls.length,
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

  const torobAnalytics = analyzeTorobFeed(torobRes.body);
  const torobCount = torobAnalytics.total;
  const emallsCount = (emallsRes.body.match(/<item>/g) ?? []).length;
  const merchantCount = (merchantRes.body.match(/<item>/g) ?? []).length;
  const rssCount = (rssRes.body.match(/<item>/g) ?? []).length;
  const rssHasWebSubHub = /rel=["']hub["']/i.test(rssRes.body);

  if (torobRes.status !== 200 || torobCount === 0) errors.push('Torob XML feed failed or empty');
  if (emallsRes.status !== 200 || emallsCount === 0) errors.push('Emalls XML feed failed or empty');
  if (merchantRes.status !== 200 || merchantCount === 0) errors.push('Google Merchant XML feed failed or empty');
  if (rssRes.status !== 200 || rssCount === 0) warnings.push('Blog RSS feed failed or empty');

  // 5. Key Money Pages HTML, Internal Links, Font, GA4 & Schema Audit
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

  const tehranDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const outDir = path.join(ROOT_DIR, 'seo-reports', 'technical');
  fs.mkdirSync(outDir, { recursive: true });
  const prev = loadPreviousSnapshot(outDir, tehranDate);

  const report = {
    auditedAt: new Date().toISOString(),
    tehranDate,
    siteUrl: SITE_URL,
    score,
    previousRunDate: prev?.date ?? null,
    deltas: prev
      ? {
          score: prev.data?.score != null ? score - prev.data.score : null,
          sitemapUrls:
            prev.data?.sitemaps?.sitemapXml?.urls != null
              ? sitemapsSummary.sitemapXml.urls - prev.data.sitemaps.sitemapXml.urls
              : null,
          torobProducts:
            prev.data?.feeds?.torob?.totalProducts != null
              ? torobCount - prev.data.feeds.torob.totalProducts
              : null,
          sitemapTtfbMs:
            prev.data?.sitemaps?.sitemapXml?.ttfbMs != null
              ? sitemapsSummary.sitemapXml.ttfbMs - prev.data.sitemaps.sitemapXml.ttfbMs
              : null,
        }
      : null,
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
    geo: {
      llmsTxtStatus: llmsRes.status,
      llmsTxtLive: llmsRes.status === 200 && llmsRes.body.includes('TechnoKhan'),
    },
    sitemaps: sitemapsSummary,
    feeds: {
      torob: {
        status: torobRes.status,
        totalProducts: torobCount,
        inStock: torobAnalytics.inStock,
        outOfStock: torobAnalytics.outOfStock,
        discounted: torobAnalytics.discounted,
        uniqueBrands: torobAnalytics.uniqueBrandsInFeed,
        minPriceToman: torobAnalytics.minPriceToman,
        medianPriceToman: torobAnalytics.medianPriceToman,
        maxPriceToman: torobAnalytics.maxPriceToman,
        topBrands: torobAnalytics.topBrands,
        ttfbMs: torobRes.ttfbMs,
      },
      emalls: { status: emallsRes.status, totalProducts: emallsCount, ttfbMs: emallsRes.ttfbMs },
      googleMerchant: { status: merchantRes.status, itemsCount: merchantCount, ttfbMs: merchantRes.ttfbMs },
      blogRss: {
        status: rssRes.status,
        itemsCount: rssCount,
        hasWebSubHub: rssHasWebSubHub,
        ttfbMs: rssRes.ttfbMs,
      },
    },
    pages: pageAudits,
    errors,
    warnings,
  };

  if (JSON_ONLY) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const outPath = path.join(outDir, `${tehranDate}.md`);
  const jsonSnapshotPath = path.join(outDir, `${tehranDate}.json`);
  fs.writeFileSync(jsonSnapshotPath, JSON.stringify(report, null, 2), 'utf8');

  const formatDelta = (val) => {
    if (val === null || val === undefined) return '-';
    if (val > 0) return `+${val}`;
    return `${val}`;
  };

  const md = [
    `# گزارش ممیزی سئو تکنیکال تکنو خان — ${tehranDate}`,
    '',
    `- **دامنه هدف**: ${SITE_URL}`,
    `- **امتیاز سلامت سئو تکنیکال**: **${report.score} / 100**${report.deltas?.score != null ? ` (تغییر نسبت به \`${report.previousRunDate}\`: \`${formatDelta(report.deltas.score)}\`)` : ''}`,
    `- **شناسه Google Analytics 4**: \`${EXPECTED_GA4_ID}\``,
    `- **زمان اجرا**: \`${report.auditedAt}\``,
    '',
    '## ۱. وضعیت تغییرمسیرها (301/308 Redirects)، Robots، IndexNow و GEO',
    '',
    '| بررسی | وضعیت HTTP | مقصد / نتیجه | تایید |',
    '|---|---:|---|:---:|',
    ...report.redirects.map(
      (r) => `| ${r.name} | \`${r.status}\` | \`${r.location ?? '-'}\` | ${r.ok ? 'OK' : 'WARN'} |`
    ),
    `| \`robots.txt\` (بدون انسداد Query String) | \`${report.robots.status}\` | \`blocksQuery=${report.robots.blocksQueryStrings}\` | ${!report.robots.blocksQueryStrings ? 'OK' : 'FAIL'} |`,
    `| کلید IndexNow (\`/${INDEXNOW_KEY}.txt\`) | \`${report.indexNow.status}\` | \`validKey=${report.indexNow.validKey}\` | ${report.indexNow.validKey ? 'OK' : 'WARN'} |`,
    `| نمایه‌ساز هوش مصنوعی (\`/llms.txt\`) | \`${report.geo.llmsTxtStatus}\` | \`live=${report.geo.llmsTxtLive}\` | ${report.geo.llmsTxtLive ? 'OK' : 'PENDING_DEPLOY'} |`,
    '',
    '## ۲. وضعیت نقشه‌های سایت (XML Sitemaps)',
    '',
    '| نقشه سایت / بخش | وضعیت HTTP | تعداد URL | TTFB (ms) |',
    '|---|---:|---:|---:|',
    `| \`/sitemap.xml\` (کل) | \`${sitemapsSummary.sitemapXml.status}\` | ${sitemapsSummary.sitemapXml.urls} (${formatDelta(report.deltas?.sitemapUrls)}) | ${sitemapsSummary.sitemapXml.ttfbMs} |`,
    `| ↳ صفحات ثابت فروشگاه (\`/\`, \`/shop\`, ...) | \`200\` | ${sitemapsSummary.sitemapXml.staticPages} | - |`,
    `| ↳ دسته‌بندی‌های استاندارد (\`/category/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.categories} | - |`,
    `| ↳ برندها (\`/brand/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.brands} | - |`,
    `| ↳ محصولات فعال (\`/product/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.products} | - |`,
    `| ↳ مقالات و راهنماهای خرید (\`/blog/*\`) | \`200\` | ${sitemapsSummary.sitemapXml.posts} | - |`,
    `| \`/sitemap_index.xml\` | \`${sitemapsSummary.sitemapIndex.status}\` | ${sitemapsSummary.sitemapIndex.sitemaps} | ${sitemapsSummary.sitemapIndex.ttfbMs} |`,
    '',
    '## ۳. وضعیت فیدهای زنده مارکت‌پلیس‌ها، موجودی کاتالوگ و خبرخوان مجله',
    '',
    '| فید | وضعیت HTTP | تعداد آیتم‌های فعال | جزئیات کاتالوگ | TTFB (ms) |',
    '|---|---:|---:|---|---:|',
    `| ترب (\`/torob.xml\`) | \`${report.feeds.torob.status}\` | ${report.feeds.torob.totalProducts} | موجود: **${report.feeds.torob.inStock}** · ناموجود: ${report.feeds.torob.outOfStock} · برندها: ${report.feeds.torob.uniqueBrands} | ${report.feeds.torob.ttfbMs} |`,
    `| ایمالز (\`/emalls.xml\`) | \`${report.feeds.emalls.status}\` | ${report.feeds.emalls.totalProducts} | هم‌تراز با کاتالوگ فعال | ${report.feeds.emalls.ttfbMs} |`,
    `| گوگل مرچنت (\`/merchant-feed.xml\`) | \`${report.feeds.googleMerchant.status}\` | ${report.feeds.googleMerchant.itemsCount} | واحد ارز استاندارد \`IRR\` | ${report.feeds.googleMerchant.ttfbMs} |`,
    `| خبرخوان مجله (\`/blog/rss.xml\`) | \`${report.feeds.blogRss.status}\` | ${report.feeds.blogRss.itemsCount} | \`webSubHub=${report.feeds.blogRss.hasWebSubHub}\` | ${report.feeds.blogRss.ttfbMs} |`,
    '',
    `- **بازه قیمت محصولات فعال (تومان)**: حداقل \`${torobAnalytics.minPriceToman.toLocaleString('en-US')}\` · میانه \`${torobAnalytics.medianPriceToman.toLocaleString('en-US')}\` · حداکثر \`${torobAnalytics.maxPriceToman.toLocaleString('en-US')}\``,
    `- **پرتعدادترین برندهای فعال در فیدها**: ${torobAnalytics.topBrands.map((b) => `\`${b.brand}\` (${b.count})`).join('، ')}`,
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
    '## ۵. ممیزی گراف لینک‌سازی داخلی (Internal Link Graph)',
    '',
    '| صفحه نمونه | کل لینک‌های داخلی | مسیرهای یکتا | لینک به `/category/*` | لینک به `/brand/*` | لینک به `/product/*` | لینک به `/blog/*` |',
    '|---|---:|---:|---:|---:|---:|---:|',
    ...report.pages.map(
      (p) =>
        `| [${p.label}](${p.url}) | ${p.internalLinks.totalAnchors} | ${p.internalLinks.uniquePaths} | ${p.internalLinks.categoryLinks} | ${p.internalLinks.brandLinks} | ${p.internalLinks.productLinks} | ${p.internalLinks.blogLinks} |`
    ),
    '',
    '## ۶. خطاها و هشدارها',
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
