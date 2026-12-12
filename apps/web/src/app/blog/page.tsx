import type { Metadata } from 'next';
import { BlogIndexClient } from '@/components/blog/blog-index-client';
import { getArticles } from '@/lib/data/repository';
import { breadcrumbJsonLd, JsonLd } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'مجله تکنو خان | راهنمای خرید گجت و لوازم جانبی دیجیتال',
  description:
    'مقاله‌های تخصصی و راهنمای خرید شارژر سریع، کابل گوشی، هدفون و ایرپاد، پاوربانک، ساعت هوشمند، هولدر و فلش مموری در مجله تکنو خان.',
  alternates: {
    canonical: '/blog',
    types: { 'application/rss+xml': '/blog/rss.xml' },
  },
  openGraph: {
    title: 'مجله تکنو خان | راهنمای خرید گجت و فناوری',
    description: 'بررسی فنی، مقایسه مدل‌ها و راهنمای انتخاب هوشمندانه تجهیزات دیجیتال.',
    url: '/blog',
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
      url: absoluteUrl(`/blog/${article.slug}`),
      datePublished: article.publishedAt,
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
