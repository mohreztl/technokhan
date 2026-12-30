import type { Metadata } from 'next';
import { FAQ } from '@technokhan/shared';
import { JsonLd, breadcrumbJsonLd, faqJsonLd } from '@/lib/seo';
import { FaqClient } from './client';

export const metadata: Metadata = {
  title: 'سوالات متداول خرید، اصالت و ارسال',
  description:
    'پاسخ سوالات متداول خریداران تکنو خان درباره اصالت کالا، گارانتی، تعرفه ارسال سریع و ۷ روز مهلت بازگشت.',
  alternates: { canonical: '/faq' },
  openGraph: {
    title: 'سوالات متداول | تکنو خان',
    description: 'پاسخ شفاف به پرسش‌های خریداران درباره اصالت، گارانتی، ارسال و بازگشت کالا.',
    url: '/faq',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'سوالات متداول | تکنو خان',
    description: 'پاسخ شفاف به پرسش‌های خریداران درباره اصالت، گارانتی، ارسال و بازگشت کالا.',
  },
};

/** Searchable FAQ page with FAQPage + BreadcrumbList structured data. */
export default function FaqPage() {
  return (
    <>
      <FaqClient />
      <JsonLd
        data={[
          faqJsonLd(FAQ),
          breadcrumbJsonLd([
            { name: 'خانه', href: '/' },
            { name: 'سوالات متداول', href: '/faq' },
          ]),
        ]}
      />
    </>
  );
}
