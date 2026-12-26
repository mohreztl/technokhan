import type { Metadata } from 'next';
import Link from 'next/link';
import { Flame, Home, PackageSearch, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'صفحه یافت نشد', robots: { index: false, follow: false } };

const POPULAR_LINKS = [
  { label: 'شارژر دیواری فست‌شارژ', href: '/category/cables-chargers?inStock=true' },
  { label: 'کابل شارژ تایپ‌سی و لایتنینگ', href: '/category/phone-cables?inStock=true' },
  { label: 'ایرپاد و هندزفری بلوتوثی', href: '/category/airpods?inStock=true' },
  { label: 'پاوربانک و مگ‌سیف', href: '/category/powerbank?inStock=true' },
  { label: 'هولدر و شارژر فندکی خودرو', href: '/category/car-chargers?inStock=true' },
  { label: 'پیگیری سفارش', href: '/track' },
] as const;

/** Branded 404 page with in-stock shortcuts and popular categories. */
export default function NotFound() {
  return (
    <div className="container-custom flex min-h-[65dvh] flex-col items-center justify-center py-14 text-center">
      <span className="flex size-24 items-center justify-center rounded-3xl border border-border bg-card shadow-xs">
        <SearchX className="size-10 text-secondary" aria-hidden="true" />
      </span>
      <p className="mt-6 text-sm font-bold text-secondary">خطای ۴۰۴</p>
      <h1 className="mt-2 text-balance text-3xl font-black sm:text-4xl">
        این صفحه در فروشگاه وجود ندارد.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
        ممکن است آدرس تغییر کرده یا کالای مورد نظر جابه‌جا شده باشد. از کالاهای موجود یا دسته‌های پرطرفدار ادامه دهید.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg" variant="secondary">
          <Link href="/shop?inStock=true">
            <Flame className="size-4" aria-hidden="true" />
            کالاهای آماده ارسال
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/shop">
            <PackageSearch className="size-4" aria-hidden="true" />
            همه محصولات
          </Link>
        </Button>
        <Button asChild size="lg" variant="ghost">
          <Link href="/">
            <Home className="size-4" aria-hidden="true" />
            صفحه اصلی
          </Link>
        </Button>
      </div>

      <div className="mt-10 w-full max-w-xl rounded-2xl border border-border bg-card p-5">
        <p className="mb-3 text-xs font-bold text-muted-foreground">دسترسی سریع به بخش‌های پربازدید</p>
        <div className="flex flex-wrap justify-center gap-2">
          {POPULAR_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-9 items-center rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
