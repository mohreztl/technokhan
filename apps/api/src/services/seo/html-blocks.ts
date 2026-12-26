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
  return input
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => {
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

function headingId(text: string, index: number): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return ascii ? `sec-${index + 1}-${ascii}` : `section-${index + 1}`;
}

/**
 * Converts HTML (from WordPress migrations, admin rich-text, or our buying-guide
 * generator) or plain multi-paragraph text into typed `ArticleBlock[]` so headings,
 * TOC anchors, bullet/numbered lists, quotes, images, and callouts render cleanly.
 */
export function parseContentToArticleBlocks(raw: string): ArticleBlock[] {
  if (!raw || !raw.trim()) return [];

  const hasHtmlTags = /<(h[1-6]|p|ul|ol|li|blockquote|img|aside|div|table)\b/i.test(raw);
  if (!hasHtmlTags) {
    return parsePlainTextBlocks(raw);
  }

  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const blocks: ArticleBlock[] = [];
  let headingCounter = 0;

  const blockRegex =
    /<(h[1-4]|ul|ol|blockquote|aside|p)\b([^>]*)>([\s\S]*?)<\/\1>|<img\b([^>]*)\/?>/gi;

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
        });
        headingCounter++;
      }
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items: string[] = [];
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const itemText = stripHtmlToText(liMatch[1] ?? '');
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
      const text = stripHtmlToText(bodyHtml);
      const tone = /warning|هشدار/i.test(attrs) ? 'warning' : 'tip';
      if (text) blocks.push({ kind: 'callout', tone, title: title || 'نکته', text });
      continue;
    }

    if (tag === 'p') {
      // Check if paragraph only wraps an image
      const innerImg = /<img\b([^>]*)\/?>/i.exec(inner);
      if (innerImg && stripHtmlToText(inner).length === 0) {
        const src = /src=["']([^"']+)["']/i.exec(innerImg[1] ?? '')?.[1]?.trim();
        const alt = decodeHtmlEntities(/alt=["']([^"']*)["']/i.exec(innerImg[1] ?? '')?.[1] ?? '').trim();
        if (src && (src.startsWith('/') || /^https?:\/\//i.test(src))) {
          blocks.push({ kind: 'image', src, alt: alt || 'تصویر مقاله' });
        }
        continue;
      }
      const text = stripHtmlToText(inner);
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
    if (/^#{1,4}\s+/.test(line)) {
      flushList();
      const text = line.replace(/^#{1,4}\s+/, '').trim();
      if (text) {
        blocks.push({ kind: 'heading', id: headingId(text, headingCounter++), text });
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
