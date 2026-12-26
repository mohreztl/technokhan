import { Suspense } from 'react';
import type { Metadata } from 'next';
import { JsonLd, contactPageJsonLd } from '@/lib/seo';
import { ContactForm } from './client';

export const metadata: Metadata = {
  title: 'تماس با ما و پشتیبانی سفارش‌ها',
  description:
    'ارتباط با پشتیبانی تکنو خان برای مشاوره خرید لوازم جانبی موبایل، پیگیری سفارش، گارانتی و خدمات پس از فروش.',
  alternates: { canonical: '/contact' },
  openGraph: {
    title: 'تماس با ما و پشتیبانی سفارش‌ها | تکنو خان',
    description: 'ارتباط مستقیم با کارشناسان تکنو خان برای مشاوره خرید و پیگیری سفارش.',
    url: '/contact',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'تماس با تکنو خان',
    description: 'پشتیبانی تخصصی سفارش‌ها و مشاوره خرید لوازم جانبی موبایل.',
  },
};

/** Contact page with support guidance and a validated contact form. */
export default function ContactPage() {
  return (
    <>
      <Suspense fallback={<div className="container-luxury min-h-[60vh] py-12" />}>
        <ContactForm />
      </Suspense>
      <JsonLd data={contactPageJsonLd()} />
    </>
  );
}
