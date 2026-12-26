import { DEFAULT_SITE_SETTINGS } from '@technokhan/shared';
import type { SiteSettings } from '@technokhan/shared';

import { prisma } from './prisma';

export const DEFAULT_SETTINGS: SiteSettings = DEFAULT_SITE_SETTINGS;

const CACHE_MS = 30_000;
let cached: { value: SiteSettings; at: number } | null = null;

export function invalidateSettingsCache() {
  cached = null;
}

const ALLOWED_TRUST_HOSTS = new Set([
  'enamad.ir',
  'www.enamad.ir',
  'trustseal.enamad.ir',
  'samandehi.ir',
  'www.samandehi.ir',
  'logo.samandehi.ir',
  'ecunion.ir',
  'www.ecunion.ir',
  'etehadiyeh.ir',
  'www.etehadiyeh.ir',
  'asnaftehran.ir',
  'www.asnaftehran.ir',
]);

function isAllowedTrustUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_TRUST_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function readAttr(tagAttrs: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = re.exec(tagAttrs);
  return (m?.[1] ?? m?.[2] ?? m?.[3])?.trim();
}

/**
 * Strictly sanitizes trust-license snippets (Enamad, Samandehi, Asnaf).
 * Only safe <a> + <img> markup pointing to official HTTPS Iranian trust-seal
 * domains is kept; all scripts, iframes, event handlers, and unknown URLs are stripped.
 */
export function sanitizeTrustBadgeHtml(raw: string | undefined | null): string {
  if (!raw || !raw.trim()) return '';
  const stripped = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const imgMatch = /<img\b([^>]*)\/?>/i.exec(stripped);
  if (!imgMatch) return '';
  const imgAttrs = imgMatch[1] ?? '';
  const src = readAttr(imgAttrs, 'src');
  if (!src || !isAllowedTrustUrl(src)) return '';

  const alt = readAttr(imgAttrs, 'alt') || 'نماد اعتماد';
  const codeAttr = readAttr(imgAttrs, 'code');
  const idAttr = readAttr(imgAttrs, 'id');
  const safeId = idAttr && /^[a-zA-Z0-9_-]{1,64}$/.test(idAttr) ? idAttr : undefined;
  const safeCode = codeAttr && /^[a-zA-Z0-9_=+-]{1,128}$/.test(codeAttr) ? codeAttr : undefined;

  const imgHtml = [
    `<img referrerpolicy="origin" src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"`,
    safeId ? ` id="${escapeAttr(safeId)}"` : '',
    safeCode ? ` code="${escapeAttr(safeCode)}"` : '',
    ' style="cursor:pointer" />',
  ].join('');

  const aMatch = /<a\b([^>]*)>/i.exec(stripped);
  const href = aMatch ? readAttr(aMatch[1] ?? '', 'href') : undefined;
  if (href && isAllowedTrustUrl(href)) {
    return `<a referrerpolicy="origin" target="_blank" rel="noopener noreferrer" href="${escapeAttr(href)}">${imgHtml}</a>`;
  }
  return imgHtml;
}

function withDefaults(row: Partial<SiteSettings> | null): SiteSettings {
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    phone: row.phone ?? DEFAULT_SETTINGS.phone,
    mobile: row.mobile ?? DEFAULT_SETTINGS.mobile,
    email: row.email ?? DEFAULT_SETTINGS.email,
    address: row.address ?? DEFAULT_SETTINGS.address,
    workingHours: row.workingHours ?? DEFAULT_SETTINGS.workingHours,
    instagram: row.instagram ?? DEFAULT_SETTINGS.instagram,
    telegram: row.telegram ?? DEFAULT_SETTINGS.telegram,
    whatsapp: row.whatsapp ?? DEFAULT_SETTINGS.whatsapp,
    enamadHtml: sanitizeTrustBadgeHtml(row.enamadHtml),
    samandehiHtml: sanitizeTrustBadgeHtml(row.samandehiHtml),
    asnafHtml: sanitizeTrustBadgeHtml(row.asnafHtml),
    updatedAt: row.updatedAt,
  };
}

export async function getSettings(): Promise<SiteSettings> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  let value: SiteSettings;
  try {
    const row = await prisma.siteSettings.findUnique({ where: { id: 'default' } });
    value = withDefaults(row);
  } catch (error) {
    console.warn('Public settings query failed; using bundled defaults', error instanceof Error ? error.name : 'UnknownError');
    value = withDefaults(null);
  }
  cached = { value, at: Date.now() };
  return value;
}

export async function saveSettings(input: SiteSettings): Promise<SiteSettings> {
  const data = {
    phone: input.phone,
    mobile: input.mobile,
    email: input.email,
    address: input.address,
    workingHours: input.workingHours,
    instagram: input.instagram,
    telegram: input.telegram,
    whatsapp: input.whatsapp,
    enamadHtml: sanitizeTrustBadgeHtml(input.enamadHtml),
    samandehiHtml: sanitizeTrustBadgeHtml(input.samandehiHtml),
    asnafHtml: sanitizeTrustBadgeHtml(input.asnafHtml),
  };
  const row = await prisma.siteSettings.upsert({
    where: { id: 'default' },
    create: { id: 'default', ...data },
    update: data,
  });
  invalidateSettingsCache();
  return withDefaults(row);
}
