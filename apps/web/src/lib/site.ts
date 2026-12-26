/** Canonical public origin of the site (no trailing slash). */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || 'https://technokhan.com').replace(/\/$/, '');
}

/** Joins a path onto `siteUrl()`; leaves already-absolute `http(s)://` URLs untouched. */
export function absoluteUrl(path = '/'): string {
  const trimmed = path.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${siteUrl()}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

/** Decodes a dynamic route segment safely without throwing URIError (HTTP 500) on malformed `%` sequences. */
export function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
