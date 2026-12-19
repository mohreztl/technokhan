import type { Metadata } from 'next';
import { ContactForm } from './client';

export const metadata: Metadata = {
  title: 'تماس با ما و پشتیبانی تخصصی سفارش‌ها',
  description:
    'ارتباط مستقیم با پشتیبانی فروشگاه تکنو خان برای مشاوره تخصصی پیش از خرید گجت و لوازم جانبی، پیگیری سفارش، گارانتی و خدمات پس از فروش.',
  alternates: { canonical: '/contact' },
};

/** Contact page with support guidance and a validated demo contact form. */
export default function ContactPage() {
  return <ContactForm />;
}
