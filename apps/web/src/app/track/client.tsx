'use client';

import * as React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, CircleSlash, Copy, ExternalLink, PackageSearch, Search, Truck } from 'lucide-react';
import {
  PAYMENT_STATUS_LABELS,
  ROUTES,
  formatToman,
  isTerminalStatus,
  toPersianDigits,
  trackingTimeline,
} from '@technokhan/shared';
import type { TrackResult } from '@technokhan/shared';
import { cn } from '@/lib/utils';
import { demoTrack } from '@/lib/api/demo';
import { formatJalaliDateTime } from '@/lib/jalali';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/premium-components';
import { StatusBadge } from '@/components/admin/status-badge';
import { showToast } from '@/components/ui/toaster';
import { lookupTrackAction } from './actions';
import type { TrackState } from './actions';

const INITIAL: TrackState = { status: 'idle' };

export function TrackPageClient({ initialCode = '' }: { initialCode?: string }) {
  const [state, submit, pending] = React.useActionState(lookupTrackAction, INITIAL);

  // The server action cannot see the demo transport — it lives in localStorage.
  // When the API is unreachable the action says so and the browser finishes the
  // lookup locally, which is the same contract `withDemoFallback` implements.
  const [fallback, setFallback] = React.useState<TrackState | null>(null);
  React.useEffect(() => {
    if (state.status !== 'unreachable') {
      setFallback(null);
      return;
    }
    let live = true;
    void demoTrack.lookup(state.values).then((response) => {
      if (!live) return;
      setFallback(
        response.ok
          ? { status: 'found', result: response.data, values: state.values }
          : { status: 'missing', message: response.error, values: state.values }
      );
    });
    return () => {
      live = false;
    };
  }, [state]);

  const shown = fallback ?? state;
  const busy = pending || state.status === 'unreachable';
  const previous = 'values' in state ? state.values : null;
  const error = shown.status === 'invalid' || shown.status === 'missing' ? shown.message : null;

  return (
    <div className="container-custom space-y-8 py-8 md:py-12">
      <SectionHeading
        as="h1"
        eyebrow="پیگیری"
        title="سفارش خود را لحظه‌ای دنبال کنید"
        subtitle="کد پیگیری‌ای که پس از ثبت سفارش برایتان پیامک شد را همراه با شمارهٔ موبایل وارد کنید. نیازی به ورود به حساب کاربری نیست."
      />

      <form
        action={submit}
        className="mx-auto grid w-full max-w-2xl gap-4 rounded-3xl border border-border/60 bg-card/80 p-5 shadow-sm backdrop-blur sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            name="code"
            label="کد پیگیری"
            placeholder="OR-9726DQ"
            dir="ltr"
            className="text-start font-mono tracking-wider"
            autoComplete="off"
            required
            startIcon={<PackageSearch />}
            defaultValue={previous?.code ?? initialCode}
            error={shown.status === 'invalid' ? shown.message : undefined}
          />
          <Input
            name="phoneNumber"
            label="شمارهٔ موبایل"
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            inputMode="numeric"
            dir="ltr"
            className="text-start"
            autoComplete="tel"
            required
            defaultValue={previous?.phoneNumber ?? ''}
          />
        </div>
        <Button type="submit" className="gap-2 sm:w-fit sm:justify-self-start" loading={busy} loadingText="در حال جست‌وجو…">
          <Search className="h-4 w-4" aria-hidden="true" />
          پیگیری
        </Button>
        <p className="text-xs leading-6 text-muted-foreground">
          کد پیگیری سفارش‌های تکنو خان با پیشوند{' '}
          <span dir="ltr" className="font-mono font-bold text-foreground">
            OR-
          </span>{' '}
          شروع می‌شود (مثلاً <span dir="ltr" className="font-mono">OR-9726DQ</span>).
        </p>
      </form>

      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            key={`error-${error}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mx-auto flex w-full max-w-2xl items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-6 text-destructive"
          >
            <CircleSlash className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">{error}</p>
              <p className="text-destructive/80">
                کد و شماره را یک بار دیگر بررسی کنید. اگر باز هم پیدا نشد،{' '}
                <Link href={ROUTES.CONTACT} className="underline underline-offset-4">
                  با ما تماس بگیرید
                </Link>
                .
              </p>
            </div>
          </motion.div>
        )}

        {shown.status === 'found' && (
          <motion.div key={shown.result.code} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <TrackResultCard result={shown.result} />
          </motion.div>
        )}
      </AnimatePresence>

      <section
        aria-labelledby="track-guide-heading"
        className="mx-auto mt-10 max-w-3xl rounded-3xl border border-border bg-card p-6 sm:p-8"
      >
        <h2 id="track-guide-heading" className="text-lg font-black text-foreground sm:text-xl">
          مراحل پردازش، بسته‌بندی و ارسال سفارش در تکنو خان
        </h2>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          بلافاصله پس از نهایی شدن خرید در فروشگاه اینترنتی تکنو خان، کد پیگیری اختصاصی (با پیشوند OR-) برای شماره موبایل ثبت‌شده پیامک می‌شود. شما در هر ساعت از شبانه‌روز می‌توانید بدون نیاز به ورود مجدد به حساب کاربری، وضعیت لحظه‌ای سفارش خود را از طریق فرم بالا استعلام بگیرید.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <h3 className="text-sm font-bold text-foreground">۱. کنترل فنی و بسته‌بندی امن</h3>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
              تمامی لوازم جانبی موبایل، شارژرها و گجت‌ها پیش از بسته‌بندی از نظر سلامت فیزیکی و اصالت بررسی و در بسته‌بندی ضربه‌گیر آماده می‌شوند.
            </p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <h3 className="text-sm font-bold text-foreground">۲. تحویل به پست یا پیک و کد رهگیری</h3>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
              سفارش‌های تهران با پیک سریع و سفارش‌های سراسر ایران با پست پیشتاز یا تیپاکس ارسال می‌شوند و کد رهگیری مرسوله در همین صفحه ثبت می‌گردد.
            </p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <h3 className="text-sm font-bold text-foreground">۳. تضمین ۷ روزه بررسی پس از تحویل</h3>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
              در صورت بروز هرگونه پرسش درباره زمان تحویل یا سلامت مرسوله، کافی است از طریق صفحه تماس با ما یا پشتیبانی آنلاین با شماره سفارش خود پیام دهید.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function TrackResultCard({ result }: { result: TrackResult }) {
  const steps = trackingTimeline(result.kind, result.status);
  const cancelled = result.status === 'cancelled';
  const done = isTerminalStatus(result.kind, result.status);
  const noun = 'سفارش';
  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast.copySuccess(text);
    } catch {
      showToast.error('کپی انجام نشد');
    }
  };

  return (
    <section className="mx-auto w-full max-w-2xl space-y-5 rounded-3xl border border-border/60 bg-card p-5 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{noun}</p>
          <div className="flex items-center gap-2">
            <p dir="ltr" className="font-mono text-lg font-black tracking-wider text-foreground">
              {result.code}
            </p>
            <button
              type="button"
              onClick={() => void copyText(result.code)}
              aria-label="کپی کد سفارش"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Copy className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <StatusBadge kind={result.kind} status={result.status} />
      </header>

      {cancelled ? (
        <p className="rounded-2xl bg-destructive/5 p-4 text-sm leading-6 text-destructive">
          این {noun} لغو شده است. برای پیگیری بیشتر با پشتیبانی تماس بگیرید.
        </p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-4">
          {steps.map((step) => (
            <li key={step.status} className="flex items-center gap-2.5 sm:flex-col sm:items-start sm:gap-2">
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors sm:h-1.5 sm:w-full sm:rounded-full sm:border-0',
                  step.done
                    ? 'border-secondary bg-secondary text-secondary-foreground'
                    : 'border-border bg-background-secondary text-muted-foreground'
                )}
              >
                <Check className={cn('h-3.5 w-3.5 sm:hidden', !step.done && 'opacity-0')} />
              </span>
              <span
                className={cn(
                  'text-xs leading-5',
                  step.current ? 'font-bold text-foreground' : step.done ? 'text-foreground/80' : 'text-muted-foreground'
                )}
              >
                {step.label}
              </span>
            </li>
          ))}
        </ol>
      )}

      <dl className="grid gap-x-6 gap-y-2.5 border-t border-border/60 pt-4 text-sm sm:grid-cols-2">
        {(
          <>
            <Row label="تعداد اقلام" value={result.itemCount ? toPersianDigits(result.itemCount) : undefined} />
            <Row label="مقصد" value={result.destination} />
            <Row label="وضعیت پرداخت" value={result.paymentStatus ? PAYMENT_STATUS_LABELS[result.paymentStatus] : undefined} />
          </>
        )}
        <Row label="مبلغ" value={formatToman(result.totalPrice)} />
        <Row label="ثبت" value={formatJalaliDateTime(result.createdAt)} />
        <Row label="آخرین تغییر" value={formatJalaliDateTime(result.updatedAt)} />
      </dl>

      {result.shipmentCode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background-secondary/70 p-3.5 text-sm">
          <span className="flex flex-wrap items-center gap-2">
            <Truck className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
            <span className="text-muted-foreground">کد رهگیری مرسولهٔ پستی:</span>
            <span dir="ltr" className="font-mono font-bold text-foreground">
              {result.shipmentCode}
            </span>
          </span>
          <span className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 px-2.5 text-xs"
              onClick={() => void copyText(result.shipmentCode!)}
            >
              <Copy className="size-3.5" aria-hidden="true" />
              کپی
            </Button>
            <Button asChild variant="secondary" size="sm" className="h-8 gap-1 px-2.5 text-xs">
              <a
                href={`https://tracking.post.ir/?id=${encodeURIComponent(result.shipmentCode)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                رهگیری در پست
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </Button>
          </span>
        </div>
      )}

      {!done && (
        <p className="text-xs leading-6 text-muted-foreground">
          وضعیت را هر زمان با همین کد می‌توانید دوباره ببینید. تغییر وضعیت برایتان پیامک هم می‌شود.
        </p>
      )}

      <Button asChild variant="outline" size="sm" className="gap-2">
        <Link href={ROUTES.ORDERS}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          سفارش‌های من
        </Link>
      </Button>
    </section>
  );
}

function Row({ label, value, dir }: { label: string; value?: React.ReactNode; dir?: 'ltr' }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-baseline justify-between gap-3 sm:justify-start sm:gap-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd dir={dir} className={cn('font-semibold text-foreground', dir === 'ltr' && 'text-start')}>
        {value}
      </dd>
    </div>
  );
}
