#!/usr/bin/env node
/**
 * TechnoKhan Live Magazine Article Publisher
 *
 * Parses SEO pillar Markdown articles (from `seo-reports/content/*.md`) with YAML frontmatter,
 * converts headings, GFM comparison tables, callouts, lists, internal product links, and FAQ
 * schemas into TechnoKhan's block-compatible HTML + metadata, and publishes idempotently to
 * `https://technokhan.com/api/v1/admin/articles`, followed by IndexNow & Google WebSub pings
 * and live HTTP 200 verification.
 *
 * Usage:
 *   node scripts/publish-article.mjs --file seo-reports/content/YYYY-MM-DD-slug.md
 *   node scripts/publish-article.mjs --latest
 *   node scripts/publish-article.mjs --all
 *   node scripts/publish-article.mjs --all --dry-run
 *   node scripts/publish-article.mjs --file <path> --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT_DIR, 'seo-reports', 'content');
const INDEXNOW_KEY = '94034k8fhd2026technokhanindexnow';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined || process.env[key] === '') {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env.automation'));
loadEnvFile(path.join(ROOT_DIR, '.env'));

const SITE_URL = (
  process.env.TECHNOKHAN_SITE_URL ||
  process.env.SITE_URL ||
  'https://technokhan.com'
).replace(/\/$/, '');
const API_BASE = (process.env.TECHNOKHAN_API_URL || `${SITE_URL}/api/v1`).replace(/\/$/, '');

function parseCliArgs(argv) {
  const args = {
    files: [],
    all: false,
    latest: false,
    dryRun: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file' || a === '--input') {
      const next = argv[++i];
      if (next) args.files.push(path.resolve(process.cwd(), next));
    } else if (a === '--all') {
      args.all = true;
    } else if (a === '--latest') {
      args.latest = true;
    } else if (a === '--dry-run') {
      args.dryRun = true;
    } else if (a === '--json') {
      args.json = true;
    }
  }
  return args;
}

function unquoteYaml(val) {
  const t = val.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).replace(/\\"/g, '"');
  }
  return t;
}

function parseFrontmatter(markdown) {
  const normalized = markdown.replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(normalized);
  if (!match) {
    return { meta: {}, body: normalized };
  }

  const yamlBlock = match[1];
  const body = match[2];
  const meta = {};
  let currentArrayKey = null;

  for (const line of yamlBlock.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const listMatch = /^\s*-\s+(.+)$/.exec(line);
    if (listMatch && currentArrayKey) {
      meta[currentArrayKey].push(unquoteYaml(listMatch[1]));
      continue;
    }
    const kvMatch = /^([A-Za-z0-9_]+)\s*:\s*(.*)$/.exec(line);
    if (kvMatch) {
      const key = kvMatch[1];
      const rawVal = kvMatch[2].trim();
      if (!rawVal) {
        meta[key] = [];
        currentArrayKey = key;
      } else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
        currentArrayKey = null;
        meta[key] = rawVal
          .slice(1, -1)
          .split(',')
          .map((item) => unquoteYaml(item))
          .filter(Boolean);
      } else {
        currentArrayKey = null;
        meta[key] = unquoteYaml(rawVal);
      }
    }
  }

  return { meta, body };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanInlineMarkdown(text) {
  return String(text)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractRelatedProductIds(markdownBody, metaRelated) {
  const found = new Set(Array.isArray(metaRelated) ? metaRelated.map(String) : []);
  const regex = /(?:https?:\/\/(?:www\.)?technokhan\.com)?\/product\/([a-zA-Z0-9_-]+)/gi;
  let m;
  while ((m = regex.exec(markdownBody)) !== null) {
    const id = decodeURIComponent(m[1]).trim();
    if (id) found.add(id);
    if (found.size >= 8) break;
  }
  return [...found].slice(0, 6);
}

function extractFaqsAndCleanBody(markdownBody) {
  const faqs = [];
  let cleaned = markdownBody;

  // 1. Extract ```json [ { question, answer } ] ``` FAQ blocks
  cleaned = cleaned.replace(/```json\s*([\s\S]*?)```/gi, (full, jsonText) => {
    try {
      const parsed = JSON.parse(jsonText.trim());
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.mainEntity)
          ? parsed.mainEntity.map((q) => ({
              question: q.name,
              answer: q.acceptedAnswer?.text,
            }))
          : [];
      const valid = items
        .filter((it) => it && typeof it.question === 'string' && typeof it.answer === 'string')
        .map((it) => ({
          question: cleanInlineMarkdown(it.question),
          answer: cleanInlineMarkdown(it.answer),
        }))
        .filter((it) => it.question.length >= 5 && it.answer.length >= 10);
      if (valid.length > 0) {
        faqs.push(...valid);
        return '';
      }
    } catch {
      // keep non-FAQ JSON blocks untouched
    }
    return full;
  });

  // Remove empty trailing FAQ section heading if its JSON block was extracted
  cleaned = cleaned.replace(
    /\n+#{2,3}\s*[^\n]*(?:سوالات متداول|پرسش‌های متداول|FAQ)[^\n]*\s*$/i,
    '\n'
  );

  // 2. Fallback: extract ### Question? / Answer pairs under an FAQ heading if no JSON block was present
  if (faqs.length === 0) {
    const faqSecMatch =
      /(?:^|\n)#{2}\s*[^\n]*(?:سوالات متداول|پرسش‌های متداول|FAQ)[^\n]*\n([\s\S]*)$/i.exec(
        cleaned
      );
    if (faqSecMatch) {
      const secBody = faqSecMatch[1];
      const qaRegex = /#{3,4}\s*([^\n]+[؟?][^\n]*)\n+([\s\S]*?)(?=\n#{2,4}\s|$)/g;
      let qm;
      while ((qm = qaRegex.exec(secBody)) !== null) {
        const question = cleanInlineMarkdown(qm[1].replace(/^[۰-۹0-9]+[.\-)]\s*/, ''));
        const answer = cleanInlineMarkdown(qm[2]);
        if (question.length >= 5 && answer.length >= 10) {
          faqs.push({ question, answer });
        }
      }
    }
  }

  return { faqs: faqs.slice(0, 10), cleanedBody: cleaned.trim() };
}

function selectCoverImage(metaCover, slug, title, tags) {
  if (metaCover && typeof metaCover === 'string' && metaCover.startsWith('/')) {
    return metaCover;
  }
  const signal = `${slug} ${title} ${(tags || []).join(' ')}`.toLowerCase();
  if (/airpod|earbud|headphone|speaker|ایرپاد|هندزفری|هدفون|اسپیکر|صوت/.test(signal)) {
    return '/images/blog/noise-cancelling.webp';
  }
  if (/powerbank|battery|پاوربانک|باتری/.test(signal)) {
    return '/images/blog/powerbank-guide.webp';
  }
  if (/charger|cable|gan|adapter|شارژر|کابل|چندراهی|آداپتور/.test(signal)) {
    return '/images/blog/gan-guide.webp';
  }
  return '/images/blog/minimal-desk.webp';
}

/**
 * Converts Markdown into TechnoKhan block-parser HTML (`h2`, `h3`, `h4`, `p`, `ul`, `ol`, `blockquote`, `aside`).
 * GFM comparison tables are converted into structured `<ul><li>` rows because `parseContentToArticleBlocks`
 * renders typed blocks (`heading`, `paragraph`, `list`, `quote`, `callout`, `image`).
 */
function convertMarkdownToTechnoKhanHtml(markdown, articleTitle) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlBlocks = [];
  let i = 0;
  let strippedFirstH1 = false;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed || /^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      i++;
      continue;
    }

    // Strip leading H1 (page header already renders <h1>{article.title}</h1>)
    if (/^#\s+/.test(trimmed)) {
      const h1Text = cleanInlineMarkdown(trimmed.replace(/^#\s+/, ''));
      if (!strippedFirstH1 || h1Text === cleanInlineMarkdown(articleTitle)) {
        strippedFirstH1 = true;
        i++;
        continue;
      }
    }

    // Headings H2..H4
    const hMatch = /^(#{2,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = Math.min(4, Math.max(2, hMatch[1].length));
      const text = cleanInlineMarkdown(hMatch[2]);
      if (text) {
        htmlBlocks.push(`<h${level}>${escapeHtml(text)}</h${level}>`);
      }
      i++;
      continue;
    }

    // GFM Markdown Table -> Structured comparison list items
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const parseCells = (row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => cleanInlineMarkdown(c));

      const headers = parseCells(trimmed);
      i += 2; // skip header + separator
      const rowItems = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = parseCells(lines[i]);
        if (cells.some(Boolean)) {
          const lead = cells[0] || '';
          const pairs = [];
          for (let c = 1; c < cells.length; c++) {
            if (!cells[c]) continue;
            const colName = headers[c] ? `${headers[c]}: ` : '';
            pairs.push(`${colName}${cells[c]}`);
          }
          const formatted =
            lead && pairs.length > 0
              ? `${lead} — ${pairs.join(' | ')}`
              : cells.filter(Boolean).join(' | ');
          if (formatted) rowItems.push(`<li>${escapeHtml(formatted)}</li>`);
        }
        i++;
      }
      if (rowItems.length > 0) {
        htmlBlocks.push(`<ul>\n${rowItems.join('\n')}\n</ul>`);
      }
      continue;
    }

    // Blockquote / Callout
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const joined = quoteLines.join(' ').trim();
      const calloutMatch = /^\*\*([^*:：]+)[:：]?\*\*\s*([\s\S]+)$/.exec(joined);
      if (calloutMatch) {
        const title = cleanInlineMarkdown(calloutMatch[1]);
        const text = cleanInlineMarkdown(calloutMatch[2]);
        const tone = /هشدار|خطر|احتیاط/.test(title) ? 'warning' : 'tip';
        htmlBlocks.push(
          `<aside class="${tone}"><strong>${escapeHtml(title)}</strong> ${escapeHtml(text)}</aside>`
        );
      } else {
        const text = cleanInlineMarkdown(joined);
        if (text) htmlBlocks.push(`<blockquote>${escapeHtml(text)}</blockquote>`);
      }
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const line = lines[i].trim();
        if (/^[-*•]\s+/.test(line)) {
          let itemText = line.replace(/^[-*•]\s+/, '');
          i++;
          while (
            i < lines.length &&
            /^\s{2,}\S/.test(lines[i]) &&
            !/^\s*[-*•]\s+/.test(lines[i]) &&
            !/^\s*[0-9۰-۹]+[.)]\s+/.test(lines[i])
          ) {
            itemText += ` ${lines[i].trim()}`;
            i++;
          }
          const cleanedItem = cleanInlineMarkdown(itemText);
          if (cleanedItem) items.push(`<li>${escapeHtml(cleanedItem)}</li>`);
        } else {
          break;
        }
      }
      if (items.length > 0) {
        htmlBlocks.push(`<ul>\n${items.join('\n')}\n</ul>`);
      }
      continue;
    }

    // Ordered list
    if (/^[0-9۰-۹]+[.)]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length) {
        const line = lines[i].trim();
        if (/^[0-9۰-۹]+[.)]\s+/.test(line)) {
          let itemText = line.replace(/^[0-9۰-۹]+[.)]\s+/, '');
          i++;
          while (
            i < lines.length &&
            /^\s{2,}\S/.test(lines[i]) &&
            !/^\s*[0-9۰-۹]+[.)]\s+/.test(lines[i])
          ) {
            const sub = lines[i].trim().replace(/^[-*•]\s+/, '');
            itemText += ` ${sub}`;
            i++;
          }
          const cleanedItem = cleanInlineMarkdown(itemText);
          if (cleanedItem) items.push(`<li>${escapeHtml(cleanedItem)}</li>`);
        } else {
          break;
        }
      }
      if (items.length > 0) {
        htmlBlocks.push(`<ol>\n${items.join('\n')}\n</ol>`);
      }
      continue;
    }

    // Fenced code block (non-FAQ)
    if (trimmed.startsWith('```')) {
      i++;
      const codeLines = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const text = cleanInlineMarkdown(codeLines.join(' '));
      if (text) htmlBlocks.push(`<p>${escapeHtml(text)}</p>`);
      continue;
    }

    // Paragraph (consume consecutive plain lines)
    const paraLines = [];
    while (i < lines.length) {
      const l = lines[i].trim();
      if (
        !l ||
        /^---+$/.test(l) ||
        /^#{1,4}\s+/.test(l) ||
        /^[-*•]\s+/.test(l) ||
        /^[0-9۰-۹]+[.)]\s+/.test(l) ||
        l.startsWith('>') ||
        l.startsWith('|') ||
        l.startsWith('```')
      ) {
        break;
      }
      paraLines.push(l);
      i++;
    }
    const paraText = cleanInlineMarkdown(paraLines.join(' '));
    if (paraText.length >= 2) {
      htmlBlocks.push(`<p>${escapeHtml(paraText)}</p>`);
    }
  }

  return htmlBlocks.join('\n\n');
}

function buildFaqFallbackHtml(faqs) {
  if (!faqs || faqs.length === 0) return '';
  const items = faqs.map(
    (f) =>
      `<aside class="tip"><strong>${escapeHtml(f.question)}</strong> ${escapeHtml(f.answer)}</aside>`
  );
  return `\n\n<h2>سوالات متداول</h2>\n\n${items.join('\n\n')}`;
}

function deriveSlugFromFilename(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base
    .replace(/^\d{4}-\d{2}-\d{2}-/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function clamp(str, max) {
  if (!str) return undefined;
  const clean = String(str).trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function buildArticlePayloadFromFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const { meta, body } = parseFrontmatter(raw);

  const slug = (meta.slug || deriveSlugFromFilename(filePath)).trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`Invalid Latin slug "${slug}" in ${filePath}`);
  }

  const h1Match = /^#\s+(.+)$/m.exec(body);
  const title = clamp(meta.title || (h1Match ? cleanInlineMarkdown(h1Match[1]) : slug), 200);
  const tags = Array.isArray(meta.tags)
    ? meta.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  const { faqs, cleanedBody } = extractFaqsAndCleanBody(body);
  const htmlContent = convertMarkdownToTechnoKhanHtml(cleanedBody, title);

  const firstParaMatch = /<p>([\s\S]*?)<\/p>/i.exec(htmlContent);
  const autoExcerpt = firstParaMatch
    ? firstParaMatch[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    : '';

  const excerpt = clamp(meta.excerpt || meta.seoDescription || autoExcerpt, 480);
  const seoTitle = clamp(meta.seoTitle || meta.metaTitle || title, 120);
  const seoDescription = clamp(meta.seoDescription || meta.metaDescription || excerpt, 255);
  const category = clamp(meta.category || 'راهنمای خرید', 60);
  const coverImage = selectCoverImage(meta.coverImage || meta.cover, slug, title, tags);
  const relatedProductIds = extractRelatedProductIds(body, meta.relatedProductIds);

  let publishedAtIso;
  const rawDate = meta.publishedAt || meta.preparedAt;
  if (rawDate) {
    const parsedDate = new Date(rawDate);
    if (!Number.isNaN(parsedDate.getTime())) {
      // Avoid future timestamp hiding or timezone drift on same-day runs
      const now = new Date();
      publishedAtIso = (parsedDate > now ? now : parsedDate).toISOString();
    }
  }

  return {
    filePath,
    payload: {
      slug,
      title,
      excerpt,
      content: htmlContent,
      category,
      coverImage,
      tags,
      author: meta.author || 'تحریریه فنی تکنو خان',
      seoTitle,
      seoDescription,
      relatedProductIds,
      faq: faqs.length > 0 ? faqs : undefined,
      isAutoGenerated: true,
      ...(publishedAtIso ? { publishedAt: publishedAtIso } : {}),
      isActive: true,
    },
    faqs,
    stats: {
      htmlBlocksCount: (htmlContent.match(/<(h[2-4]|p|ul|ol|blockquote|aside)\b/gi) || []).length,
      faqsCount: faqs.length,
      relatedProductsCount: relatedProductIds.length,
      tagsCount: tags.length,
    },
  };
}

async function resolveAdminToken() {
  if (process.env.TECHNOKHAN_ADMIN_TOKEN) {
    return process.env.TECHNOKHAN_ADMIN_TOKEN.trim();
  }
  const username = (
    process.env.TECHNOKHAN_ADMIN_USERNAME ||
    process.env.ADMIN_USERNAME ||
    process.env.ADMIN_PHONE ||
    ''
  ).trim();
  const password = (
    process.env.TECHNOKHAN_ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    ''
  ).trim();

  if (!username || !password) {
    throw new Error(
      'Missing TechnoKhan admin credentials. Set TECHNOKHAN_ADMIN_USERNAME and TECHNOKHAN_ADMIN_PASSWORD (or TECHNOKHAN_ADMIN_TOKEN) in c:/Users/MoHreZ/Documents/GitHub/technokhan/.env.automation'
    );
  }

  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  const token = json?.data?.token || json?.token;
  if (!res.ok || !token) {
    throw new Error(
      `TechnoKhan admin login failed (${res.status}): ${JSON.stringify(json)}`
    );
  }
  return token;
}

async function findExistingArticleBySlug(token, slug) {
  const url = `${API_BASE}/admin/articles?search=${encodeURIComponent(slug)}&limit=50`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Failed listing admin articles (${res.status}): ${txt}`);
  }
  const json = await res.json();
  const items = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.items)
      ? json.data.items
      : [];
  return items.find((it) => it.slug === slug) || null;
}

async function pingIndexNowAndWebSub(slug) {
  const articleUrl = `${SITE_URL}/blog/${slug}`;
  const urls = [articleUrl, `${SITE_URL}/blog`, `${SITE_URL}/sitemap.xml`];
  const host = new URL(SITE_URL).hostname;
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: urls,
  };

  const indexNowResults = [];
  for (const endpoint of ['https://api.indexnow.org/indexnow', 'https://yandex.com/indexnow']) {
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      indexNowResults.push({ endpoint, status: r.status, ok: r.status === 200 || r.status === 202 });
    } catch (err) {
      indexNowResults.push({ endpoint, status: 0, ok: false, error: String(err) });
    }
  }

  let webSubOk = false;
  try {
    const form = new URLSearchParams({
      'hub.mode': 'publish',
      'hub.url': `${SITE_URL}/blog/rss.xml`,
    });
    const wr = await fetch('https://pubsubhubbub.appspot.com/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    });
    webSubOk = wr.status >= 200 && wr.status < 300;
  } catch {
    webSubOk = false;
  }

  return { indexNowResults, webSubOk };
}

async function verifyLiveArticleUrl(slug) {
  const liveUrl = `${SITE_URL}/blog/${slug}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(liveUrl, {
        headers: { 'User-Agent': 'TechnoKhan-Article-Publisher/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 200) {
        return { liveUrl, status: 200, verified: true };
      }
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
      else return { liveUrl, status: res.status, verified: false };
    } catch (err) {
      if (attempt === 3) {
        return { liveUrl, status: 0, verified: false, error: String(err) };
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return { liveUrl, status: 0, verified: false };
}

async function publishSingleArticle(item, token) {
  const { payload, faqs } = item;
  const existing = await findExistingArticleBySlug(token, payload.slug);

  const method = existing ? 'PUT' : 'POST';
  const endpoint = existing
    ? `${API_BASE}/admin/articles/${existing.id}`
    : `${API_BASE}/admin/articles`;

  const res = await fetch(endpoint, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Failed to ${existing ? 'update' : 'create'} article "${payload.slug}" (${res.status}): ${JSON.stringify(json)}`
    );
  }

  const saved = json?.data || json;

  // If the deployed API container hasn't persisted `faq` column yet, append visible FAQ callouts so Q&As still render on the page
  if (faqs.length > 0 && (!Array.isArray(saved?.faq) || saved.faq.length === 0) && saved?.id) {
    const contentWithFaq = `${payload.content}${buildFaqFallbackHtml(faqs)}`;
    await fetch(`${API_BASE}/admin/articles/${saved.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ content: contentWithFaq }),
      signal: AbortSignal.timeout(20000),
    }).catch(() => undefined);
  }

  const syndication = await pingIndexNowAndWebSub(payload.slug);
  const verification = await verifyLiveArticleUrl(payload.slug);

  return {
    action: existing ? 'updated' : 'created',
    id: saved?.id || existing?.id,
    slug: payload.slug,
    title: payload.title,
    liveUrl: verification.liveUrl,
    liveStatus: verification.status,
    verified: verification.verified,
    stats: item.stats,
    syndication,
  };
}

function collectTargetFiles(args) {
  if (args.files.length > 0) return args.files;
  if (!fs.existsSync(CONTENT_DIR)) {
    throw new Error(`Content directory not found: ${CONTENT_DIR}`);
  }
  const mdFiles = fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => path.join(CONTENT_DIR, f));

  if (mdFiles.length === 0) {
    throw new Error(`No Markdown articles found in ${CONTENT_DIR}`);
  }
  if (args.latest) return [mdFiles[mdFiles.length - 1]];
  if (args.all) return mdFiles;

  throw new Error(
    'Specify --file <path>, --latest, or --all (optional: --dry-run, --json)'
  );
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const targetFiles = collectTargetFiles(args);
  const prepared = targetFiles.map((f) => buildArticlePayloadFromFile(f));

  if (args.dryRun) {
    const preview = prepared.map((p) => ({
      file: path.relative(ROOT_DIR, p.filePath),
      slug: p.payload.slug,
      title: p.payload.title,
      category: p.payload.category,
      coverImage: p.payload.coverImage,
      seoTitle: p.payload.seoTitle,
      relatedProductIds: p.payload.relatedProductIds,
      stats: p.stats,
    }));
    if (args.json) {
      console.log(JSON.stringify({ ok: true, dryRun: true, articles: preview }, null, 2));
    } else {
      console.log(`[dry-run] Validated ${preview.length} TechnoKhan article(s):`);
      for (const a of preview) {
        console.log(
          `  - ${a.slug} (${a.stats.htmlBlocksCount} blocks, ${a.stats.faqsCount} FAQs, ${a.stats.relatedProductsCount} products, cover: ${a.coverImage})`
        );
      }
    }
    return;
  }

  const token = await resolveAdminToken();
  const results = [];
  for (const item of prepared) {
    const result = await publishSingleArticle(item, token);
    results.push(result);
  }

  if (args.json) {
    console.log(JSON.stringify({ ok: true, count: results.length, results }, null, 2));
  } else {
    for (const r of results) {
      console.log(
        `[${r.action.toUpperCase()}] ${r.title}\n  URL: ${r.liveUrl} (HTTP ${r.liveStatus})`
      );
    }
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error('[publish-article] ERROR:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
