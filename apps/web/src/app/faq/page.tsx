import type { Metadata } from 'next';
import { FAQ } from '@technokhan/shared';
import { FaqClient } from './client';

export const metadata: Metadata = {
  title: 'سوالات متداول خرید، اصالت و ارسال',
  description:
    'پاسخ شفاف به سوالات متداول خریداران تکنو خان درباره تضمین اصالت کالا، گارانتی، زمان ارسال، مهلت ۷ روزه بازگشت و انتخاب شارژر و گجت.',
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
