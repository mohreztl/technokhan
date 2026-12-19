import type { Metadata } from 'next';
import { FAQ } from '@technokhan/shared';
import { FaqClient } from './client';

export const metadata: Metadata = {
  title: 'سوالات متداول خرید، اصالت کالا، گارانتی و ارسال',
  description:
    'پاسخ شفاف به پرسش‌های متداول خریداران درباره تضمین اصالت و سلامت کالا، زمان ارسال سفارش، مهلت ۷ روزه بازگشت، گارانتی و پرداخت آنلاین در فروشگاه تکنو خان.',
  alternates: { canonical: '/faq' },
};

/** Searchable FAQ page with FAQPage structured data. */
export default function FaqPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map((item) => ({ '@type': 'Question', name: item.question, acceptedAnswer: { '@type': 'Answer', text: item.answer } })),
  };
  return <><FaqClient /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} /></>;
}
