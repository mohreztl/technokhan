import { APP_NAME } from '@technokhan/shared';
import { getArticles } from '@/lib/data/repository';
import { absoluteUrl, siteUrl } from '@/lib/site';
import { escapeXml } from '@/lib/xml';

export const dynamic = 'force-dynamic';

/** RSS 2.0 feed for the TechnoKhan Persian technical magazine (`/blog/rss.xml`). */
export async function GET() {
  const base = siteUrl();
  const articles = await getArticles({ limit: 100 });

  const latestArticleMs = articles.reduce((max, a) => {
    const t = new Date(a.updatedAt ?? a.publishedAt).getTime();
    return Number.isFinite(t) && t > max ? t : max;
  }, 0);
  const lastBuildDate = latestArticleMs > 0 ? new Date(latestArticleMs).toUTCString() : new Date().toUTCString();

  const items = articles
    .map((article) => {
      const url = `${base}/blog/${encodeURIComponent(article.slug)}`;
      const parsedDate = new Date(article.publishedAt);
      const pubDate = Number.isNaN(parsedDate.getTime()) ? lastBuildDate : parsedDate.toUTCString();
      const coverUrl = article.cover?.trim() ? absoluteUrl(article.cover) : '';
      const coverType = coverUrl.endsWith('.png')
        ? 'image/png'
        : coverUrl.endsWith('.jpg') || coverUrl.endsWith('.jpeg')
        ? 'image/jpeg'
        : 'image/webp';
      return [
        '    <item>',
        `      <title>${escapeXml(article.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <category>${escapeXml(article.category)}</category>`,
        ...(article.author?.name ? [`      <author>${escapeXml(article.author.name)}</author>`] : []),
        ...(coverUrl ? [`      <enclosure url="${escapeXml(coverUrl)}" type="${coverType}" length="0" />`] : []),
        `      <description>${escapeXml(article.seoDescription ?? article.excerpt)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`مجله ${APP_NAME}`)}</title>
    <link>${escapeXml(`${base}/blog`)}</link>
    <atom:link href="${escapeXml(`${base}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
    <description>راهنمای خرید گجت، لوازم جانبی موبایل و بررسی تخصصی فناوری در مجله تکنو خان</description>
    <language>fa-IR</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600',
    },
  });
}
