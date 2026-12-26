import type { ArticleBlock } from '@technokhan/shared';
import { cleanPersianText } from '@technokhan/shared';

const ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&zwnj;': '\u200c',
  '&zwj;': '\u200d',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&laquo;': '«',
  '&raquo;': '»',
  '&ndash;': '–',
  '&mdash;': '—',
  '&hellip;': '…',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
    const lower = entity.toLowerCase();
    if (ENTITY_MAP[lower] !== undefined) return ENTITY_MAP[lower]!;
    const dec = /^&#(\d+);$/.exec(lower);
    if (dec) {
      const cp = Number(dec[1]);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : entity;
    }
    const hex = /^&#x([0-9a-f]+);$/.exec(lower);
    if (hex) {
      const cp = parseInt(hex[1]!, 16);
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : entity;
    }
    return entity;
  });
}

export function stripHtmlToText(html: string): string {
  return cleanPersianText(
    decodeHtmlEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
    )
  );
}

/**
 * Strips HTML while preserving safe internal/storefront anchor links as inline `[label](href)`
 * tokens so contextual SEO internal links survive from HTML/CMS into rendered `<Link>` tags.
 */
function htmlToInlineText(html: string): string {
  const withLinks = html.replace(
    /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_full, rawHref: string, rawLabel: string) => {
      const label = stripHtmlToText(rawLabel).replace(/[\[\]]/g, '').trim();
      const href = decodeHtmlEntities(rawHref).trim();
      if (!label) return '';
      if (href.startsWith('/') && !href.startsWith('//')) {
        return `[${label}](${href})`;
      }
      if (/^https:\/\/(?:www\.)?technokhan\.com(\/[^\s)]*)?$/i.test(href)) {
        const rel = href.replace(/^https:\/\/(?:www\.)?technokhan\.com/i, '') || '/';
        return `[${label}](${rel})`;
      }
      return label;
    }
  );
  return stripHtmlToText(withLinks);
}

function headingId(text: string, index: number): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return ascii ? `sec-${index + 1}-${ascii}` : `section-${index + 1}`;
}

function parseTableBlock(tableHtml: string): ArticleBlock | null {
  const rows: string[][] = [];
  let headers: string[] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(tableHtml)) !== null) {
    const rowHtml = trMatch[1] ?? '';
    const cells: string[] = [];
    let isHeaderRow = false;
    const cellRegex = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
      if (cellMatch[1]?.toLowerCase() === 'th') isHeaderRow = true;
      cells.push(stripHtmlToText(cellMatch[2] ?? ''));
    }
    if (cells.length === 0) continue;
    if (isHeaderRow && headers.length === 0) {
      headers = cells;
    } else {
      rows.push(cells);
    }
  }

  if (headers.length === 0 && rows.length > 1) {
    headers = rows.shift()!;
  }
  if (headers.length === 0 && rows.length === 0) return null;
  return { kind: 'table', headers, rows };
}

/**
 * Converts HTML (from WordPress migrations, admin rich-text, or our buying-guide
 * generator) or plain multi-paragraph text into typed `ArticleBlock[]` so H2/H3
 * headings, TOC anchors, bullet/numbered lists, comparison tables, quotes, images,
 * internal links, and callouts render cleanly.
 */
export function parseContentToArticleBlocks(raw: string): ArticleBlock[] {
  if (!raw || !raw.trim()) return [];
  // Guard regex against absurdly large untrusted payloads
  const bounded = raw.length > 250_000 ? raw.slice(0, 250_000) : raw;

  const hasHtmlTags = /<(h[1-6]|p|ul|ol|li|blockquote|img|aside|div|table)\b/i.test(bounded);
  if (!hasHtmlTags) {
    return parsePlainTextBlocks(bounded);
  }

  const cleaned = bounded
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const blocks: ArticleBlock[] = [];
  let headingCounter = 0;

  const blockRegex =
    /<(h[1-4]|ul|ol|blockquote|aside|table|p)\b([^>]*)>([\s\S]*?)<\/\1>|<img\b([^>]*)\/?>/gi;

  let match: RegExpExecArray | null;
  let matchedAny = false;

  while ((match = blockRegex.exec(cleaned)) !== null) {
    matchedAny = true;
    const tag = match[1]?.toLowerCase();
    const attrs = match[2] ?? '';
    const inner = match[3] ?? '';
    const imgAttrs = match[4];

    if (imgAttrs !== undefined) {
      const src = /src=["']([^"']+)["']/i.exec(imgAttrs)?.[1]?.trim();
      const alt = decodeHtmlEntities(/alt=["']([^"']*)["']/i.exec(imgAttrs)?.[1] ?? '').trim();
      if (src && (src.startsWith('/') || /^https?:\/\//i.test(src))) {
        blocks.push({ kind: 'image', src, alt: alt || 'تصویر مقاله' });
      }
      continue;
    }

    if (!tag) continue;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const text = stripHtmlToText(inner);
      if (text.length >= 2) {
        const customId = /id=["']([^"']+)["']/i.exec(attrs)?.[1]?.trim();
        blocks.push({
          kind: 'heading',
          id: customId || headingId(text, headingCounter),
          text,
          level: tag === 'h3' || tag === 'h4' ? 3 : 2,
        });
        headingCounter++;
      }
      continue;
    }

    if (tag === 'table') {
      const tableBlock = parseTableBlock(inner);
      if (tableBlock) blocks.push(tableBlock);
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const itemText = htmlToInlineText(liMatch[1] ?? '');
        if (itemText) items.push(itemText);
      }
      if (items.length > 0) {
        blocks.push({ kind: 'list', ordered: tag === 'ol', items });
      }
      continue;
    }

    if (tag === 'blockquote') {
      const text = stripHtmlToText(inner);
      if (text) blocks.push({ kind: 'quote', text });
      continue;
    }

    if (tag === 'aside') {
      const titleMatch = /<strong\b[^>]*>([\s\S]*?)<\/strong>/i.exec(inner);
      const title = titleMatch ? stripHtmlToText(titleMatch[1] ?? '') : 'نکته کاربردی';
      const bodyHtml = titleMatch ? inner.replace(titleMatch[0], '') : inner;
      const text = htmlToInlineText(bodyHtml);
      const tone = /warning|هشدار/i.test(attrs) ? 'warning' : 'tip';
      if (text) blocks.push({ kind: 'callout', tone, title: title || 'نکته', text });
      continue;
    }

    if (tag === 'p') {
      const innerImg = /<img\b([^>]*)\/?>/i.exec(inner);
      if (innerImg && stripHtmlToText(inner).length === 0) {
        const src = /src=["']([^"']+)["']/i.exec(innerImg[1] ?? '')?.[1]?.trim();
        const alt = decodeHtmlEntities(/alt=["']([^"']*)["']/i.exec(innerImg[1] ?? '')?.[1] ?? '').trim();
        if (src && (src.startsWith('/') || /^https?:\/\//i.test(src))) {
          blocks.push({ kind: 'image', src, alt: alt || 'تصویر مقاله' });
        }
        continue;
      }
      const text = htmlToInlineText(inner);
      if (text.length >= 2) {
        blocks.push({ kind: 'paragraph', text });
      }
    }
  }

  if (!matchedAny || blocks.length === 0) {
    return parsePlainTextBlocks(stripHtmlToText(cleaned));
  }

  return blocks;
}

function parsePlainTextBlocks(raw: string): ArticleBlock[] {
  const lines = decodeHtmlEntities(raw)
    .split(/\r?\n+/)
    .map((line) => cleanPersianText(line))
    .filter(Boolean);

  const blocks: ArticleBlock[] = [];
  let headingCounter = 0;
  let pendingList: string[] = [];

  const flushList = () => {
    if (pendingList.length > 0) {
      blocks.push({ kind: 'list', ordered: false, items: [...pendingList] });
      pendingList = [];
    }
  };

  for (const line of lines) {
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      flushList();
      const hashes = headingMatch[1]!.length;
      const text = headingMatch[2]!.trim();
      if (text) {
        blocks.push({
          kind: 'heading',
          id: headingId(text, headingCounter++),
          text,
          level: hashes >= 3 ? 3 : 2,
        });
      }
      continue;
    }
    if (/^[-•*]\s+/.test(line)) {
      const item = line.replace(/^[-•*]\s+/, '').trim();
      if (item) pendingList.push(item);
      continue;
    }
    flushList();
    blocks.push({ kind: 'paragraph', text: line });
  }
  flushList();

  return blocks;
}
