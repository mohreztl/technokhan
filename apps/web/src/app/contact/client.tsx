'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Headphones, Mail, MessageSquareText, ShieldCheck } from 'lucide-react';
import { CONTACT, contactSchema, type ContactSchemaInput } from '@technokhan/shared';
import { contactApi } from '@/lib/api/endpoints';
import { useSettings } from '@/lib/hooks/use-settings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SupportContactLinks } from '@/components/support/support-contact-links';
import { cn } from '@/lib/utils';

/** Validated contact form with URL `?subject=` support, dynamic contact settings, and accessible feedback. */
export function ContactForm() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get('subject')?.trim() || 'راهنمای انتخاب محصول';
  const settings = useSettings();
  const supportEmail = settings.email?.trim() || CONTACT.email;

  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactSchemaInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { subject: initialSubject },
  });

  React.useEffect(() => {
    const paramSubject = searchParams.get('subject')?.trim();
    if (paramSubject) setValue('subject', paramSubject);
  }, [searchParams, setValue]);

  const submit = async (values: ContactSchemaInput) => {
    setFeedback(null);
    const result = await contactApi.send(values);
    if (result.ok) {
      setFeedback({ ok: true, text: `${result.data.message}. کد پیگیری: ${result.data.id}` });
      reset({ subject: 'راهنمای انتخاب محصول' });
    } else {
      setFeedback({
        ok: false,
        text: result.error || 'ارسال پیام انجام نشد. اتصال را بررسی و دوباره تلاش کنید.',
      });
    }
  };

  return (
    <div className="container-custom grid gap-10 py-8 sm:py-12 lg:grid-cols-[0.85fr_1.15fr]">
      <section>
        <Badge variant="original">فرم ثبت پیام و مشاوره</Badge>
        <h2 className="mt-5 text-2xl font-black leading-tight sm:text-3xl">قبل از خرید، سؤال بپرسید.</h2>
        <p className="mt-4 text-sm leading-8 text-muted-foreground">
          درباره سازگاری دستگاه، اصالت، گارانتی یا وضعیت سفارش بنویسید. تیکت شما ثبت می‌شود و کارشناسان برای پاسخ با شما تماس می‌گیرند.
        </p>
        <div className="mt-8 space-y-4">
          <SupportItem
            icon={Mail}
            title="ایمیل پشتیبانی"
            text={
              <a href={`mailto:${supportEmail}`} dir="ltr" className="font-mono text-secondary hover:underline">
                {supportEmail}
              </a>
            }
          />
          <SupportItem
            icon={Headphones}
            title="راهنمای انتخاب"
            text="دستگاه و بودجه را در پیام مشخص کنید تا پیشنهاد دقیق‌تر باشد."
          />
          <SupportItem
            icon={ShieldCheck}
            title="بازبینی اصالت"
            text="مدل و شماره سریال را بنویسید تا مسیر بررسی روشن شود."
          />
        </div>
        <h2 className="mb-3 mt-8 text-sm font-bold">ارتباط مستقیم</h2>
        <SupportContactLinks />
      </section>

      <form
        onSubmit={handleSubmit(submit)}
        noValidate
        aria-labelledby="contact-form-title"
        className="rounded-3xl border border-border bg-card p-5 sm:p-7"
      >
        <MessageSquareText className="mb-5 size-7 text-secondary" aria-hidden="true" />
        <h2 id="contact-form-title" className="sr-only">
          فرم ثبت تیکت پشتیبانی
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="نام و نام خانوادگی" required autoComplete="name" error={errors.name?.message} {...register('name')} />
          <Input label="شماره موبایل" required type="tel" inputMode="tel" dir="ltr" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Input label="ایمیل (اختیاری)" type="email" dir="ltr" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input label="موضوع" required error={errors.subject?.message} {...register('subject')} />
        </div>
        <Textarea
          className="mt-5"
          label="پیام"
          required
          rows={5}
          placeholder="مدل دستگاه، بودجه یا شماره سفارش را بنویسید."
          error={errors.message?.message}
          {...register('message')}
        />
        <Button type="submit" size="lg" className="mt-6 w-full" loading={isSubmitting} loadingText="در حال ثبت پیام…">
          ثبت تیکت
        </Button>
        {feedback && (
          <p
            role={feedback.ok ? 'status' : 'alert'}
            className={cn(
              'mt-4 rounded-xl border p-3.5 text-sm font-medium leading-7',
              feedback.ok
                ? 'border-success/35 bg-success/10 text-success'
                : 'border-destructive/35 bg-destructive/10 text-destructive'
            )}
          >
            {feedback.text}
          </p>
        )}
      </form>

      <section aria-labelledby="contact-support-guide" className="rounded-3xl border border-border bg-card p-6 sm:p-8 lg:col-span-2">
        <h2 id="contact-support-guide" className="text-lg font-black text-foreground">
          راهنمای دریافت پاسخ سریع‌تر از پشتیبانی تکنو خان
        </h2>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          تیم پشتیبانی و مشاوره تخصصی تکنو خان همه‌روزه از شنبه تا پنجشنبه پاسخ‌گوی پرسش‌های شما درباره انتخاب لوازم جانبی سازگار با گوشی‌های سامسونگ، آیفون و شیائومی، استعلام موجودی لحظه‌ای، شرایط ارسال تهران و شهرستان و پیگیری وضعیت سفارش‌ها است. اگر برای انتخاب شارژر فست‌شارژ (۲۰، ۲۵، ۴۵ یا ۶۵ وات)، کابل تایپ‌سی مناسب، پاوربانک یا هندزفری بلوتوثی نیاز به راهنمایی دارید، در متن پیام مدل دقیق دستگاه و بازه بودجه خود را بنویسید تا مناسب‌ترین گزینه‌های موجود را همراه با دلیل فنی به شما معرفی کنیم.
        </p>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          برای پیگیری سفارش‌های ثبت‌شده نیز درج کد پیگیری سفارش (شروع‌شده با OR-) باعث تسریع در بررسی وضعیت بسته‌بندی و کد رهگیری پستی می‌شود. همچنین در صورت هرگونه سوال درباره ضمانت سلامت فیزیکی یا مهلت ۷ روزه بررسی فنی کالا، کارشناسان خدمات پس از فروش تکنو خان تا حل کامل موضوع همراه شما خواهند بود.
        </p>
      </section>
    </div>
  );
}

function SupportItem({ icon: Icon, title, text }: { icon: typeof Mail; title: string; text: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card">
        <Icon className="size-5 text-secondary" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-sm font-bold">{title}</h2>
        <p className="mt-1 text-sm leading-7 text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
