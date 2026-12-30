import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, Headphones, Mail, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { CONTACT } from '@technokhan/shared';
import { JsonLd, contactPageJsonLd } from '@/lib/seo';
import { Badge } from '@/components/ui/badge';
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

/** Contact page with full SSR semantic heading, support guide and validated interactive form. */
export default function ContactPage() {
  return (
    <>
      <section className="container-custom pt-8 sm:pt-12">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 lg:p-10">
          <Badge variant="original">تماس با تکنو خان</Badge>
          <h1 className="mt-4 text-3xl font-black leading-tight text-foreground sm:text-4xl lg:text-5xl">
            تماس با ما و پشتیبانی سفارش‌های تکنو خان
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-8 text-muted-foreground sm:text-base">
            تیم پشتیبانی و مشاوره تخصصی فروشگاه اینترنتی تکنو خان آماده پاسخگویی به پرسش‌های شما درباره انتخاب شارژر فست‌شارژ سازگار با گوشی، تشخیص اصالت کابل و هندزفری، پیگیری سفارش‌ها، شرایط گارانتی و خدمات پس از فروش است.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-secondary">
                <Clock className="size-4" aria-hidden="true" />
                ساعات پاسخگویی
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                شنبه تا پنجشنبه از ساعت ۸ صبح تا ۲۰ شب (پاسخگویی سریع به تیکت‌ها و پیام‌ها)
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-secondary">
                <Truck className="size-4" aria-hidden="true" />
                ارسال سریع تهران و سراسر ایران
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                پست پیشتاز سراسری ۱۵۰ هزار تومان، ارسال سریع تهران ۳۰۰ هزار تومان یا پیک پس‌کرایه و ارسال رایگان بالای ۵ میلیون تومان.
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-secondary">
                <ShieldCheck className="size-4" aria-hidden="true" />
                تضمین اصالت و ۷ روز مهلت بازگشت
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                تمامی کالاهای دیجیتال پیش از ارسال بررسی فنی شده و با ضمانت سلامت فیزیکی تحویل می‌شوند.
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-secondary">
                <MapPin className="size-4" aria-hidden="true" />
                راه‌های ارتباط مستقیم
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                تهران — ایمیل پشتیبانی:{' '}
                <a href={`mailto:${CONTACT.email}`} dir="ltr" className="font-mono text-secondary hover:underline">
                  {CONTACT.email}
                </a>
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <Link href="/track" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 font-bold text-foreground hover:border-secondary hover:text-secondary">
              <Headphones className="size-3.5" aria-hidden="true" />
              پیگیری آنلاین سفارش
            </Link>
            <Link href="/faq" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 font-bold text-foreground hover:border-secondary hover:text-secondary">
              <Mail className="size-3.5" aria-hidden="true" />
              سوالات متداول ارسال و گارانتی
            </Link>
            <Link href="/shop" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 font-bold text-foreground hover:border-secondary hover:text-secondary">
              مشاهده فروشگاه لوازم جانبی موبایل
            </Link>
          </div>
        </div>
      </section>
      <Suspense fallback={<div className="container-custom min-h-[420px] py-10" />}>
        <ContactForm />
      </Suspense>
      <JsonLd data={contactPageJsonLd()} />
    </>
  );
}
