import type { Metadata } from 'next';
import { ContactForm } from './client';

export const metadata: Metadata = {
  title: 'تماس با ما و پشتیبانی سفارش‌ها',
  description:
    'ارتباط مستقیم با پشتیبانی فروشگاه تکنو خان برای مشاوره تخصصی خرید لوازم جانبی موبایل، پیگیری سفارش، گارانتی و خدمات پس از فروش.',
  alternates: { canonical: '/contact' },
};

/** Contact page with support guidance and a validated demo contact form. */
export default function ContactPage() {
  return <ContactForm />;
}
