import { siteUrl } from '@/lib/site';

export const revalidate = 3600;

/**
 * Legacy WordPress / Yoast sitemap index compatibility (`/sitemap_index.xml`),
 * referencing the canonical `/sitemap.xml` feed so Search Console properties
 * previously configured with `sitemap_index.xml` resolve without error.
 */
export async function GET() {
  const base = siteUrl();
  const now = new Date().toISOString();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${base}/sitemap.xml</loc>
    <lastmod>${now}</lastmod>
  </sitemap>
</sitemapindex>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, stale-while-revalidate=3600',
    },
  });
}
