'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  Clock,
  ExternalLink,
  MailOpen,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { APP_NAME, ROUTES, formatToman, toPersianDigits } from '@technokhan/shared';
import { useAdminDashboard } from '@/lib/hooks/use-admin';
import { formatJalali, formatJalaliDateTime } from '@/lib/jalali';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { StatCard } from '@/components/admin/stat-card';
import { StatusBadge } from '@/components/admin/status-badge';
import { DetailCard } from '@/components/admin/detail-card';
import { EmptyState } from '@/components/admin/data-table';
import { ErrorBanner } from '@/components/admin/error-banner';
import { orderCode } from '@/components/admin/format';

const QUICK_ACTIONS = [
  { href: '/admin/products?new=1', label: 'محصول جدید', icon: Package },
  { href: '/admin/orders?status=pending', label: 'سفارش‌های در انتظار', icon: Clock },
] as const;

export function AdminDashboardClient() {
  const { data, isLoading, isFetching, isError, error, refetch } = useAdminDashboard();
  const stats = data;
  const unread = stats?.unreadMessages ?? 0;

  return (
    <>
      <AdminPageHeader
        title="داشبورد"
        subtitle={`خلاصهٔ وضعیت ${APP_NAME} · ${formatJalali(new Date(), true)}`}
        actions={
          <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
            به‌روزرسانی
          </Button>
        }
      />

      {isError && <ErrorBanner message={error.message} onRetry={() => refetch()} className="mb-5" />}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          icon={<Wallet />}
          label="درآمد پرداخت‌شده"
          value={stats?.revenue ?? 0}
          unit="تومان"
          accent="success"
          loading={isLoading}
          className="col-span-2 md:col-span-1"
        />
        <StatCard icon={<Users />} label="کاربران" value={stats?.users ?? 0} href="/admin/users" accent="navy" loading={isLoading} />
        <StatCard icon={<ShoppingBag />} label="سفارش‌ها" value={stats?.orders ?? 0} href="/admin/orders" loading={isLoading} />
        <StatCard
          icon={<Clock />}
          label="سفارش‌های در انتظار"
          value={stats?.pendingOrders ?? 0}
          href="/admin/orders?status=pending"
          accent="warning"
          loading={isLoading}
        />
      </div>

      {unread > 0 && (
        <Link
          href="/admin/messages?filter=unread"
          className="mt-4 flex items-center gap-3 rounded-2xl border border-secondary/50 bg-secondary/10 p-4 transition-colors hover:bg-secondary/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary" aria-hidden="true">
            <MailOpen className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-foreground">
              {toPersianDigits(unread)} پیام خوانده‌نشده دارید
            </span>
            <span className="block text-xs text-muted-foreground">پیام‌های فرم تماس منتظر پاسخ شما هستند.</span>
          </span>
          <ChevronLeft className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}

      <section className="mt-6" aria-label="دسترسی سریع">
        <h2 className="mb-2 text-sm font-bold text-muted-foreground">دسترسی سریع</h2>
        <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {QUICK_ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <Button key={a.href} asChild variant="outline" size="sm" className="h-11 shrink-0 gap-2 rounded-xl border-border sm:h-10">
                <Link href={a.href}>
                  {a.href.includes('new=1') ? <Plus className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />}
                  {a.label}
                </Link>
              </Button>
            );
          })}
          <Button asChild variant="ghost" size="sm" className="h-11 shrink-0 gap-2 rounded-xl sm:h-10">
            <Link href={ROUTES.HOME}>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              مشاهدهٔ سایت
            </Link>
          </Button>
        </div>
      </section>

      {stats?.readiness && (
        <section className="mt-6" aria-label="چک‌لیست آمادگی فروشگاه">
          <DetailCard
            title="وضعیت آمادگی و سلامت عملیات فروشگاه"
            icon={<ShieldCheck />}
            action={
              <Link
                href="/admin/settings"
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline dark:text-secondary"
              >
                تنظیمات
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  ok: stats.readiness.paymentConfigured,
                  label: `درگاه پرداخت (${stats.readiness.paymentProvider === 'zibal' ? 'زیبال' : 'زرین‌پال'})`,
                  hint: stats.readiness.paymentConfigured ? 'فعال و متصل' : 'نیاز به تنظیم کد مرچنت',
                  href: '/admin/settings',
                },
                {
                  ok: stats.readiness.smsConfigured && stats.readiness.smsPatternConfigured,
                  label: 'سرویس پیامک و پترن OTP',
                  hint: !stats.readiness.smsConfigured
                    ? 'اطلاعات پنل پیامک وارد نشده'
                    : stats.readiness.smsPatternConfigured
                      ? 'پترن خدماتی فعال است'
                      : 'کد پترن خدماتی OTP تنظیم شود',
                  href: '/admin/settings',
                },
                {
                  ok: stats.readiness.enamadConfigured,
                  label: 'نماد اعتماد الکترونیکی (اینماد)',
                  hint: stats.readiness.enamadConfigured ? 'در فوتر فعال است' : 'کد اینماد هنوز ثبت نشده',
                  href: '/admin/settings',
                },
                {
                  ok: stats.readiness.lowStockProducts === 0,
                  label: `موجودی انبار (${toPersianDigits(stats.readiness.inStockProducts)} موجود)`,
                  hint:
                    stats.readiness.lowStockProducts > 0
                      ? `${toPersianDigits(stats.readiness.lowStockProducts)} کالا رو به اتمام (۱ تا ۳ عدد)`
                      : `${toPersianDigits(stats.readiness.outOfStockProducts)} کالای ناموجود`,
                  href: '/admin/products?stockStatus=low_stock',
                },
                {
                  ok: stats.readiness.pendingReviews === 0,
                  label: 'نظرات در انتظار تأیید',
                  hint:
                    stats.readiness.pendingReviews > 0
                      ? `${toPersianDigits(stats.readiness.pendingReviews)} نظر منتظر بررسی`
                      : 'همه نظرات بررسی شده‌اند',
                  href: '/admin/reviews',
                },
                {
                  ok: stats.readiness.pendingStockAlerts === 0,
                  label: 'درخواست‌های «موجود شد خبرم کن»',
                  hint:
                    stats.readiness.pendingStockAlerts > 0
                      ? `${toPersianDigits(stats.readiness.pendingStockAlerts)} مشتری منتظر شارژ مجدد کالا`
                      : 'درخواست در انتظاری نیست',
                  href: '/admin/products?stockStatus=out_of_stock',
                  icon: BellRing,
                },
              ].map((item) => {
                const Icon = item.icon ?? (item.ok ? CheckCircle2 : AlertTriangle);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/60 p-3.5 transition-colors hover:border-secondary/60 hover:bg-muted/40"
                  >
                    <Icon
                      className={`mt-0.5 size-4 shrink-0 ${item.ok ? 'text-success' : 'text-amber-500'}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{item.hint}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </DetailCard>
        </section>
      )}

      <div className="mt-6">
        <DetailCard
          title="آخرین سفارش‌ها"
          icon={<ShoppingBag />}
          contentClassName="p-0"
          action={
            <Link href="/admin/orders" className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline dark:text-secondary">
              همه
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {isLoading ? (
            <ListSkeleton />
          ) : !stats || stats.recentOrders.length === 0 ? (
            <div className="py-8">
              <EmptyState icon={<ShoppingBag />} title="هنوز سفارشی ثبت نشده" />
            </div>
          ) : (
            <ul className="divide-y divide-border/50">
              {stats.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex min-h-[64px] items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-foreground" dir="ltr">
                          {orderCode(o)}
                        </span>
                        <StatusBadge kind="order" status={o.status} size="sm" />
                        <StatusBadge kind="payment" status={o.paymentStatus} size="sm" withDot={false} />
                      </div>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {o.shippingAddress?.fullName ?? '—'} · {formatJalaliDateTime(o.createdAt)}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-sm font-bold text-foreground">{formatToman(o.totalPrice)}</p>
                      <p className="text-[11px] text-muted-foreground">{toPersianDigits(o.items.length)} قلم</p>
                    </div>
                    <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DetailCard>

      </div>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}
