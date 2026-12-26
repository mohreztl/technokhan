import type { Metadata } from 'next';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { ContactForm } from './client';

export const metadata: Metadata = {
  title: 'تماس با ما و پشتیبانی سفارش‌ها',
  description:
    'ارتباط مستقیم با پشتیبانی فروشگاه تکنو خان برای مشاوره تخصصی خرید لوازم جانبی موبایل، پیگیری سفارش، گارانتی و خدمات پس از فروش.',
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
      <ContactForm />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'خانه', href: '/' },
          { name: 'تماس با ما', href: '/contact' },
        ])}
      />
    </>
  );
}
