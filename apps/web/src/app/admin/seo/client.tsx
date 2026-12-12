'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  GitFork,
  Globe,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { SeoProductAuditItem, SeoRedirectItem } from '@technokhan/shared';
import { toPersianDigits } from '@technokhan/shared';
import {
  useAdminSeoMutations,
  useAdminSeoProducts,
  useAdminSeoRedirects,
  useAdminSeoSummary,
} from '@/lib/hooks/use-admin';
import { formatJalali } from '@/lib/jalali';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { DataTable, type DataTableColumn } from '@/components/admin/data-table';
import { ErrorBanner } from '@/components/admin/error-banner';
import { FiltersBar } from '@/components/admin/filters-bar';
import { SearchInput } from '@/components/admin/search-input';
import { StatCard } from '@/components/admin/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const PRODUCT_FILTER_OPTIONS = [
  { value: 'all', label: 'همه کالاهای فعال و پیش‌نویس موجود' },
  { value: 'needs_attention', label: 'نیازمند بهبود سئو (امتیاز زیر ۸۵)' },
  { value: 'draft_needs_image', label: 'پیش‌نویس‌های موجود سپیدار (نیازمند تصویر)' },
  { value: 'optimized', label: 'کاملاً بهینه (امتیاز ۸۵ تا ۱۰۰)' },
];

const JOB_LABELS: Record<string, string> = {
  full_pipeline: 'پایپ‌لاین کامل سئو',
  product_enrichment: 'غنی‌سازی محصولات و پیش‌نویس‌ها',
  content_generation: 'تولید راهنماهای خرید و لینک‌سازی',
  redirect_sync: 'همگام‌سازی ریدایرکت‌های ۳۰۱ وردپرس',
  indexnow_push: 'ارسال آنی IndexNow و پاک‌سازی کش',
};

const REASON_LABELS: Record<string, string> = {
  wordpress_migration: 'مهاجرت وردپرس',
  slug_change: 'تغییر خودکار اسلاگ',
  manual: 'ثبت دستی ادمین',
};

function CoverageBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {toPersianDigits(count)} از {toPersianDigits(total)} ({toPersianDigits(pct)}٪)
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-secondary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function AdminSeoClient() {
  const summaryQuery = useAdminSeoSummary();
  const { runJob, enrichProduct, createRedirect, deleteRedirect } = useAdminSeoMutations();

  // Products audit state
  const [prodFilter, setProdFilter] = React.useState('all');
  const [prodSearch, setProdSearch] = React.useState('');
  const [prodPage, setProdPage] = React.useState(1);

  // Redirects state
  const [redirSearch, setRedirSearch] = React.useState('');
  const [redirPage, setRedirPage] = React.useState(1);
  const [sourcePath, setSourcePath] = React.useState('');
  const [targetPath, setTargetPath] = React.useState('');

  const productsQuery = useAdminSeoProducts({
    filter: prodFilter,
    search: prodSearch || undefined,
    page: prodPage,
    limit: 15,
  });

  const redirectsQuery = useAdminSeoRedirects({
    search: redirSearch || undefined,
    page: redirPage,
    limit: 20,
  });

  const summary = summaryQuery.data;
  const activeCount = summary?.products.active ?? 0;

  const triggerJob = (
    jobType: 'full_pipeline' | 'product_enrichment' | 'content_generation' | 'redirect_sync' | 'indexnow_push'
  ) => {
    runJob.mutate(
      { jobType },
      {
        onSuccess: (res) => {
          toast.success(`${JOB_LABELS[jobType]} با موفقیت اجرا شد`, {
            description: `${toPersianDigits(res.itemsScanned)} مورد بررسی و ${toPersianDigits(res.itemsUpdated)} مورد بروزرسانی شد.`,
          });
        },
        onError: (err) => {
          toast.error('اجرای اتوماسیون با خطا مواجه شد', { description: err.message });
        },
      }
    );
  };

  const handleEnrichOne = (item: SeoProductAuditItem) => {
    enrichProduct.mutate(item.id, {
      onSuccess: () => {
        toast.success('سئو محصول بروزرسانی شد', { description: item.name });
      },
      onError: (err) => {
        toast.error('بروزرسانی ناموفق بود', { description: err.message });
      },
    });
  };

  const handleAddRedirect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourcePath.trim() || !targetPath.trim()) return;
    createRedirect.mutate(
      {
        sourcePath: sourcePath.startsWith('/') ? sourcePath.trim() : `/${sourcePath.trim()}`,
        targetPath:
          targetPath.startsWith('/') || /^https?:\/\//i.test(targetPath.trim())
            ? targetPath.trim()
            : `/${targetPath.trim()}`,
        statusCode: 301,
        reason: 'manual',
      },
      {
        onSuccess: () => {
          toast.success('ریدایرکت ۳۰۱ ثبت شد');
          setSourcePath('');
          setTargetPath('');
        },
        onError: (err) => toast.error('ثبت ریدایرکت ناموفق بود', { description: err.message }),
      }
    );
  };

  const productColumns: DataTableColumn<SeoProductAuditItem>[] = [
    {
      key: 'name',
      header: 'محصول',
      cell: (row) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-bold text-foreground">{row.name}</span>
            {row.slug && row.isActive && (
              <Link
                href={`/product/${row.slug}`}
                target="_blank"
                className="text-muted-foreground hover:text-secondary"
                aria-label="مشاهده در سایت"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            دسته: {row.category}
            {row.brand ? ` · برند: ${row.brand}` : ''}
            {row.sku ? ` · کد: ${row.sku}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={row.isActive ? 'stock' : 'muted'}>
            {row.isActive ? 'فعال در سایت' : 'پیش‌نویس سپیدار'}
          </Badge>
          <Badge variant={row.stock > 0 ? 'original' : 'outline'}>
            {row.stock > 0 ? `موجود (${toPersianDigits(row.stock)})` : 'ناموجود'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'score',
      header: 'امتیاز سئو',
      cell: (row) => (
        <Badge
          variant={row.seoScore >= 85 ? 'stock' : row.seoScore >= 65 ? 'gold' : 'muted'}
          className="tabular-nums"
        >
          {toPersianDigits(row.seoScore)} / ۱۰۰
        </Badge>
      ),
    },
    {
      key: 'issues',
      header: 'وضعیت چک‌لیست',
      hideOnMobile: true,
      cell: (row) =>
        row.issues.length === 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            تکمیل و استاندارد
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{row.issues.slice(0, 2).join(' · ')}</span>
        ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      cell: (row) => (
        <Button
          size="sm"
          variant="outline"
          disabled={enrichProduct.isPending}
          onClick={() => handleEnrichOne(row)}
        >
          <Wand2 className="size-3.5" aria-hidden="true" />
          غنی‌سازی
        </Button>
      ),
    },
  ];

  const redirectColumns: DataTableColumn<SeoRedirectItem>[] = [
    {
      key: 'source',
      header: 'مسیر قدیمی (مبدأ)',
      cell: (row) => (
        <code className="rounded bg-muted px-2 py-1 text-xs font-semibold" dir="ltr">
          {row.sourcePath}
        </code>
      ),
    },
    {
      key: 'target',
      header: 'مسیر جدید (مقصد ۳۰۱)',
      cell: (row) => (
        <code className="rounded bg-secondary/10 px-2 py-1 text-xs font-semibold text-secondary" dir="ltr">
          {row.targetPath}
        </code>
      ),
    },
    {
      key: 'reason',
      header: 'منشأ قانون',
      hideOnMobile: true,
      cell: (row) => <Badge variant="outline">{REASON_LABELS[row.reason] ?? row.reason}</Badge>,
    },
    {
      key: 'hits',
      header: 'تعداد هدایت',
      cell: (row) => (
        <span className="text-xs font-bold tabular-nums">{toPersianDigits(row.hitCount)} بار</span>
      ),
    },
    {
      key: 'delete',
      header: '',
      cell: (row) => (
        <IconButton
          label="حذف ریدایرکت"
          icon={<Trash2 className="size-4 text-destructive" aria-hidden="true" />}
          variant="ghost"
          onClick={() =>
            deleteRedirect.mutate(row.id, {
              onSuccess: () => toast.success('ریدایرکت حذف شد'),
              onError: (err) => toast.error('حذف ناموفق بود', { description: err.message }),
            })
          }
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="مرکز سئو و اتوماسیون هوشمند"
        subtitle="مدیریت خودکار متادیتا، غنی‌سازی کاتالوگ سپیدار، تولید راهنماهای خرید، ریدایرکت‌های ۳۰۱ و ایندکس آنی"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => summaryQuery.refetch()}
              disabled={summaryQuery.isFetching}
            >
              <RefreshCw
                className={`size-4 ${summaryQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              بروزرسانی آمار
            </Button>
            <Button
              size="sm"
              onClick={() => triggerJob('full_pipeline')}
              disabled={runJob.isPending}
            >
              {runJob.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              اجرای پایپ‌لاین کامل سئو
            </Button>
          </div>
        }
      />

      {summaryQuery.isError && (
        <ErrorBanner
          message={summaryQuery.error?.message ?? 'خطا در دریافت وضعیت سئو'}
          onRetry={() => summaryQuery.refetch()}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Activity />}
          label="امتیاز کلی سلامت سئو"
          value={summary?.overallScore ?? 0}
          unit="از ۱۰۰"
          hint={`میانگین امتیاز محصولات: ${toPersianDigits(summary?.products.avgSeoScore ?? 0)}`}
          accent="success"
          loading={summaryQuery.isLoading}
        />
        <StatCard
          icon={<Wand2 />}
          label="محصولات فعال غنی‌شده"
          value={summary?.products.withSpecifications ?? 0}
          unit={`از ${toPersianDigits(activeCount)}`}
          hint={`${toPersianDigits(summary?.products.inStockActive ?? 0)} کالای موجود در ویترین`}
          accent="gold"
          loading={summaryQuery.isLoading}
        />
        <StatCard
          icon={<BookOpen />}
          label="مقالات و راهنماهای خرید"
          value={summary?.articles.active ?? 0}
          unit="مقاله فعال"
          hint={`${toPersianDigits(summary?.articles.autoGenerated ?? 0)} راهنمای خرید داده‌محور`}
          accent="navy"
          loading={summaryQuery.isLoading}
        />
        <StatCard
          icon={<GitFork />}
          label="ریدایرکت‌های ۳۰۱ فعال"
          value={summary?.redirects.active ?? 0}
          unit="مسیر"
          hint={`${toPersianDigits(summary?.redirects.totalHits ?? 0)} هدایت ثبت‌شده`}
          accent="warning"
          loading={summaryQuery.isLoading}
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList label="بخش‌های مدیریت سئو">
          <TabsTrigger value="overview">اتوماسیون‌ها و پوشش سئو</TabsTrigger>
          <TabsTrigger value="products">ممیزی سئو محصولات</TabsTrigger>
          <TabsTrigger value="redirects">ریدایرکت‌های ۳۰۱</TabsTrigger>
          <TabsTrigger value="feeds">فیدها، GA4 و IndexNow</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-black text-foreground">۱. موتور غنی‌سازی کاتالوگ و سپیدار</h2>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    استخراج خودکار برند، مدل، توان، ظرفیت و جدول مشخصات فنی، تولید عنوان و متای سئو، اصلاح حروف عربی و فعال‌سازی خودکار پیش‌نویس‌های موجود دارای تصویر.
                  </p>
                </div>
                <Badge variant="stock">خودکار</Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs text-muted-foreground">
                  توضیحات خام سپیدار باقی‌مانده:{' '}
                  <strong className="text-foreground">
                    {toPersianDigits(summary?.products.placeholderDescriptions ?? 0)}
                  </strong>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={runJob.isPending}
                  onClick={() => triggerJob('product_enrichment')}
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  اجرای غنی‌سازی محصولات
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-black text-foreground">۲. موتور تولید راهنماهای خرید و لینک‌سازی</h2>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    تولید خودکار مقالات راهنمای خرید بر اساس آمار زنده کاتالوگ، اسکیمای FAQPage و اتصال دوطرفه مقالات، دسته‌بندی‌ها و محصولات مرتبط.
                  </p>
                </div>
                <Badge variant="stock">خودکار</Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs text-muted-foreground">
                  مقالات متصل به محصولات:{' '}
                  <strong className="text-foreground">
                    {toPersianDigits(summary?.articles.withRelatedProducts ?? 0)}
                  </strong>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={runJob.isPending}
                  onClick={() => triggerJob('content_generation')}
                >
                  <BookOpen className="size-3.5" aria-hidden="true" />
                  تولید و بروزرسانی مقالات
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-black text-foreground">۳. نگهبان ریدایرکت ۳۰۱ و مهاجرت وردپرس</h2>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    ثبت خودکار ریدایرکت ۳۰۱ هنگام تغییر اسلاگ محصول/مقاله و نگاشت مسیرهای قدیمی وردپرس برای جلوگیری از خطای ۴۰۴ در Search Console.
                  </p>
                </div>
                <Badge variant="gold">محافظت فعال</Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs text-muted-foreground">
                  قوانین فعال: <strong className="text-foreground">{toPersianDigits(summary?.redirects.active ?? 0)}</strong>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={runJob.isPending}
                  onClick={() => triggerJob('redirect_sync')}
                >
                  <GitFork className="size-3.5" aria-hidden="true" />
                  همگام‌سازی مسیرهای قدیمی
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-black text-foreground">۴. ایندکس آنی IndexNow و کش ISR</h2>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    پاک‌سازی آنی کش Next.js پس از تغییرات کاتالوگ یا سینک شبانه سپیدار و ارسال دسته‌ای تمام URLهای عمومی به موتورهای جستجو.
                  </p>
                </div>
                <Badge variant={summary?.integrations.indexNowConfigured ? 'stock' : 'muted'}>
                  {summary?.integrations.indexNowConfigured ? 'متصل' : 'غیرفعال'}
                </Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-xs text-muted-foreground">
                  زمان‌بند خودکار سرور:{' '}
                  <strong className="text-foreground">
                    {summary?.integrations.cronEnabled
                      ? `هر ${toPersianDigits(summary.integrations.cronIntervalHours)} ساعت`
                      : 'غیرفعال'}
                  </strong>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={runJob.isPending}
                  onClick={() => triggerJob('indexnow_push')}
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  ارسال آنی همه URLها
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-foreground">شاخص‌های پوشش سئو محصولات فعال</h2>
                <span className="text-xs text-muted-foreground">
                  پیش‌نویس‌های موجود در انتظار عکس:{' '}
                  <strong className="text-foreground">
                    {toPersianDigits(summary?.products.draftInStockNeedsImage ?? 0)}
                  </strong>
                </span>
              </div>
              <div className="space-y-3.5">
                <CoverageBar
                  label="عنوان سئو استاندارد (SEO Title)"
                  count={summary?.products.withSeoTitle ?? 0}
                  total={activeCount}
                />
                <CoverageBar
                  label="متا دیسکریپشن اختصاصی (Meta Description)"
                  count={summary?.products.withSeoDescription ?? 0}
                  total={activeCount}
                />
                <CoverageBar
                  label="جدول مشخصات فنی ساختاریافته (Schema PropertyValue)"
                  count={summary?.products.withSpecifications ?? 0}
                  total={activeCount}
                />
                <CoverageBar
                  label="نگاشت به دسته‌بندی استاندارد با URL لاتین"
                  count={summary?.products.withMappedCategory ?? 0}
                  total={activeCount}
                />
                <CoverageBar
                  label="تشخیص و اتصال به صفحه برند"
                  count={summary?.products.withBrand ?? 0}
                  total={activeCount}
                />
                <CoverageBar
                  label="تگ‌های جستجو و ارتباط معنایی"
                  count={summary?.products.withTags ?? 0}
                  total={activeCount}
                />
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 font-black text-foreground">تاریخچه اجراهای اخیر اتوماسیون</h2>
              {summary?.recentRuns && summary.recentRuns.length > 0 ? (
                <div className="space-y-2.5">
                  {summary.recentRuns.slice(0, 7).map((run) => (
                    <div
                      key={run.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-foreground">
                          {JOB_LABELS[run.jobType] ?? run.jobType}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatJalali(new Date(run.startedAt))} · محرک: {run.trigger}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-muted-foreground tabular-nums">
                          {toPersianDigits(run.itemsUpdated)} تغییر
                        </span>
                        <Badge
                          variant={
                            run.status === 'completed'
                              ? 'stock'
                              : run.status === 'failed'
                                ? 'muted'
                                : 'gold'
                          }
                        >
                          {run.status === 'completed'
                            ? 'موفق'
                            : run.status === 'failed'
                              ? 'خطا'
                              : 'در حال اجرا'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  هنوز اجرایی ثبت نشده است؛ روی «اجرای پایپ‌لاین کامل سئو» کلیک کنید.
                </p>
              )}
            </section>
          </div>
        </TabsContent>

        <TabsContent value="products" className="space-y-4">
          <FiltersBar
            chips={PRODUCT_FILTER_OPTIONS}
            value={prodFilter}
            onChange={(v) => {
              setProdFilter(v);
              setProdPage(1);
            }}
            chipsLabel="فیلتر وضعیت سئو محصولات"
            end={
              <SearchInput
                value={prodSearch}
                onChange={(v) => {
                  setProdSearch(v);
                  setProdPage(1);
                }}
                placeholder="جستجوی نام کالا، کد سپیدار (SKU) یا برند..."
              />
            }
          />

          <DataTable
            columns={productColumns}
            rows={productsQuery.data?.items ?? []}
            rowKey={(r) => r.id}
            loading={productsQuery.isLoading}
            fetching={productsQuery.isFetching}
            pagination={productsQuery.data?.pagination}
            onPageChange={setProdPage}
            empty={{
              title: 'موردی با این فیلتر یافت نشد',
              description: 'فیلتر وضعیت یا عبارت جستجو را تغییر دهید.',
            }}
          />
        </TabsContent>

        <TabsContent value="redirects" className="space-y-5">
          <form
            onSubmit={handleAddRedirect}
            className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <Input
              label="مسیر قدیمی (مبدأ)"
              placeholder="/old-wordpress-slug"
              dir="ltr"
              value={sourcePath}
              onChange={(e) => setSourcePath(e.target.value)}
            />
            <Input
              label="مسیر جدید (مقصد ۳۰۱)"
              placeholder="/blog/new-slug یا /product/..."
              dir="ltr"
              value={targetPath}
              onChange={(e) => setTargetPath(e.target.value)}
            />
            <Button type="submit" disabled={createRedirect.isPending}>
              <Plus className="size-4" aria-hidden="true" />
              افزودن ریدایرکت ۳۰۱
            </Button>
          </form>

          <FiltersBar
            end={
              <SearchInput
                value={redirSearch}
                onChange={(v) => {
                  setRedirSearch(v);
                  setRedirPage(1);
                }}
                placeholder="جستجوی مسیر مبدأ یا مقصد..."
              />
            }
          />

          <DataTable
            columns={redirectColumns}
            rows={redirectsQuery.data?.items ?? []}
            rowKey={(r) => r.id}
            loading={redirectsQuery.isLoading}
            fetching={redirectsQuery.isFetching}
            pagination={redirectsQuery.data?.pagination}
            onPageChange={setRedirPage}
            empty={{
              title: 'هنوز ریدایرکتی ثبت نشده است',
              description: 'با اجرای همگام‌سازی، مسیرهای قدیمی وردپرس به‌صورت خودکار اضافه می‌شوند.',
            }}
          />
        </TabsContent>

        <TabsContent value="feeds" className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-black text-foreground">
                  <Globe className="size-4 text-secondary" aria-hidden="true" />
                  Google Analytics 4 & Search Console
                </span>
                <Badge variant={summary?.integrations.gaMeasurementId ? 'stock' : 'gold'}>
                  {summary?.integrations.gaMeasurementId ? 'فعال در پروداکشن' : 'آماده تنظیم'}
                </Badge>
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                شناسه اندازه‌گیری GA4 متصل به دامنه <code dir="ltr">technokhan.com</code> و پراپرتی Search Console:
              </p>
              <code
                dir="ltr"
                className="mt-3 block rounded-xl bg-muted px-3 py-2 text-sm font-bold text-foreground"
              >
                {summary?.integrations.gaMeasurementId || 'G-94034K8FHD'}
              </code>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-black text-foreground">
                  <FileCode2 className="size-4 text-secondary" aria-hidden="true" />
                  کلید تایید مالکیت IndexNow
                </span>
                <Badge variant="stock">فعال</Badge>
              </div>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                فایل تایید مالکیت IndexNow به‌صورت خودکار در ریشه سایت سرو می‌شود:
              </p>
              {summary?.integrations.indexNowKey && (
                <Link
                  href={`/${summary.integrations.indexNowKey}.txt`}
                  target="_blank"
                  dir="ltr"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-xs font-bold text-foreground hover:text-secondary"
                >
                  /{summary.integrations.indexNowKey}.txt
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 font-black text-foreground">فیدهای زنده سئو و مارکت‌پلیس‌ها</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(summary?.integrations.feeds ?? []).map((feed) => (
                <Link
                  key={feed.path}
                  href={feed.path}
                  target="_blank"
                  className="group flex flex-col justify-between rounded-xl border border-border bg-background p-4 transition-colors hover:border-secondary/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground group-hover:text-secondary">
                        {feed.label}
                      </span>
                      <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                      {feed.description}
                    </p>
                  </div>
                  <code dir="ltr" className="mt-3 text-[11px] font-semibold text-secondary">
                    {feed.path}
                  </code>
                </Link>
              ))}
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
