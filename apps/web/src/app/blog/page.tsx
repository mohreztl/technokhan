import type { Metadata } from 'next';
import { BlogIndexClient } from '@/components/blog/blog-index-client';
import { getArticles } from '@/lib/data/repository';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'مجله تخصصی و راهنمای خرید گجت و لوازم جانبی',
  description:
    'مقالات تخصصی، مقایسه فنی و راهنمای خرید شارژر فست‌شارژ، کابل، ایرپاد، پاوربانک و ساعت هوشمند در مجله تکنو خان.',
  alternates: {
    canonical: '/blog',
    types: { 'application/rss+xml': '/blog/rss.xml' },
  },
  openGraph: {
    title: 'مجله تکنو خان | راهنمای خرید گجت و فناوری',
    description: 'بررسی فنی، مقایسه مدل‌ها و راهنمای انتخاب هوشمندانه تجهیزات دیجیتال.',
    url: '/blog',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'مجله تکنو خان | راهنمای خرید گجت',
    description: 'بررسی فنی، مقایسه مدل‌ها و راهنمای انتخاب هوشمندانه تجهیزات دیجیتال.',
  },
};

/** Magazine index loaded from Fastify (PostgreSQL + auto buying guides + bundled editorial fallback). */
export default async function BlogPage() {
  const articles = await getArticles({ limit: 100 });
  const blogJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'مجله تکنو خان',
    url: absoluteUrl('/blog'),
    inLanguage: 'fa-IR',
    blogPost: articles.slice(0, 30).map((article) => ({
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.seoDescription ?? article.excerpt,
      image: article.cover ? absoluteUrl(article.cover) : absoluteUrl('/images/blog/gan-guide.webp'),
      url: absoluteUrl(`/blog/${article.slug}`),
      datePublished: article.publishedAt,
      dateModified: article.updatedAt ?? article.publishedAt,
      author: { '@type': 'Organization', name: article.author?.name || 'تحریریه تکنو خان' },
    })),
  };

  return (
    <>
      <BlogIndexClient articles={articles} />
      <JsonLd
        data={[
          blogJsonLd,
          breadcrumbJsonLd([
            { name: 'خانه', href: '/' },
            { name: 'مجله تکنو خان', href: '/blog' },
          ]),
        ]}
      />
    </>
  );
}
