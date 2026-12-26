import type { Metadata } from 'next';
import { ROUTES } from '@technokhan/shared';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { TrackPageClient } from './client';

export const metadata: Metadata = {
  title: 'پیگیری سفارش و وضعیت ارسال',
  description:
    'پیگیری آنلاین وضعیت ثبت، بسته‌بندی و کد رهگیری پستی سفارش‌های فروشگاه تکنو خان با کد سفارش و شماره موبایل، بدون نیاز به ورود.',
  alternates: { canonical: ROUTES.TRACK },
  openGraph: {
    title: 'پیگیری سفارش | تکنو خان',
    description: 'کد پیگیری و شمارهٔ موبایل را وارد کنید تا وضعیت سفارش خود را آنلاین ببینید.',
    url: ROUTES.TRACK,
  },
  twitter: {
    card: 'summary',
    title: 'پیگیری سفارش | تکنو خان',
    description: 'پیگیری آنلاین وضعیت ارسال و کد رهگیری مرسوله در تکنو خان.',
  },
};

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  // Read on the server rather than with useSearchParams(), which would force the
  // whole page to bail out to client rendering and take the no-JS form with it.
  const { code } = await searchParams;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'خانه', href: ROUTES.HOME },
          { name: 'پیگیری سفارش', href: ROUTES.TRACK },
        ])}
      />
      <TrackPageClient initialCode={code?.trim() ?? ''} />
    </>
  );
}
