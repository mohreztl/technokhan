import type { Metadata } from 'next';
import { LEGAL_DOCS } from '@technokhan/shared';
import { LegalPage } from '@/components/pages/legal-page';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';

const doc = LEGAL_DOCS.privacy;

export const metadata: Metadata = {
  title: doc.title,
  description: doc.description,
  alternates: { canonical: '/privacy' },
  openGraph: { title: `${doc.title} | تکنو خان`, description: doc.description, url: '/privacy' },
  twitter: { card: 'summary', title: `${doc.title} | تکنو خان`, description: doc.description },
};

export default function PrivacyPage() {
  return (
    <>
      <LegalPage doc={doc} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'خانه', href: '/' },
          { name: doc.title, href: '/privacy' },
        ])}
      />
    </>
  );
}
