'use client';

import * as React from 'react';
import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import { FAQ, toPersianDigits } from '@technokhan/shared';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const FAQ_CATEGORIES = Array.from(new Set(FAQ.map((item) => item.category).filter(Boolean))) as string[];

/**
 * Searchable & category-filterable Persian FAQ using native `<details>/<summary>`
 * so ALL 8 Q&A answers exist in initial SSR HTML (full Google FAQPage JSON-LD parity, 0 KB framer-motion).
 */
export function FaqClient() {
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState<string>('all');

  const normalizedQuery = query.trim().toLocaleLowerCase('fa');
  const items = FAQ.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!normalizedQuery) return true;
    return `${item.question} ${item.answer} ${item.category ?? ''}`
      .toLocaleLowerCase('fa')
      .includes(normalizedQuery);
  });

  return (
    <div className="container-custom max-w-4xl py-8 sm:py-12">
      <header className="mb-8 text-center">
        <Badge variant="original">پاسخ روشن، پیش از انتخاب</Badge>
        <h1 className="mt-4 text-4xl font-black">سوالات متداول تکنو خان</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          اصالت، ارسال، گارانتی، پرداخت و فناوری؛ بدون پاسخ مبهم.
        </p>
      </header>

      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        label="جستجو در سوالات"
        placeholder="مثلاً گارانتی، ارسال یا GaN"
        startIcon={<Search />}
      />

      {FAQ_CATEGORIES.length > 1 && (
        <div
          role="group"
          aria-label="فیلتر دسته‌بندی سوالات"
          className="mt-4 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
            className={cn(
              'min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors',
              category === 'all'
                ? 'border-secondary bg-secondary/15 text-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-secondary/50 hover:text-foreground'
            )}
          >
            همه موضوعات ({toPersianDigits(FAQ.length)})
          </button>
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                'min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors',
                category === cat
                  ? 'border-secondary bg-secondary/15 text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-secondary/50 hover:text-foreground'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <h2 className="mt-6 text-lg font-black text-foreground">
        پرسش‌های پرتکرار درباره خرید، اصالت و ارسال
      </h2>
      <p className="mt-1.5 text-xs text-muted-foreground">{toPersianDigits(items.length)} پاسخ</p>

      {items.length > 0 ? (
        <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card px-5">
          {items.map((item, idx) => (
            <details
              key={item.id ?? `faq-${idx}`}
              open={idx === 0 && !normalizedQuery && category === 'all'}
              className="group py-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-foreground sm:text-base">
                <span className="flex flex-wrap items-center gap-2.5">
                  {item.category && (
                    <Badge variant="muted" size="sm">
                      {item.category}
                    </Badge>
                  )}
                  <span>{item.question}</span>
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-sm leading-8 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm font-bold text-foreground">
            پرسشی با عبارت «{query}» پیدا نشد.
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            عبارت دیگری امتحان کنید یا فیلتر را بازنشانی کنید.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 gap-1.5"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            نمایش همه سوالات
          </Button>
        </div>
      )}

      <section
        aria-labelledby="faq-buying-assurance"
        className="mt-12 rounded-3xl border border-border bg-card p-6 sm:p-8"
      >
        <h2 id="faq-buying-assurance" className="text-lg font-black text-foreground">
          چرا خرید لوازم جانبی موبایل و گجت از تکنو خان مطمئن است؟
        </h2>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          بخش زیادی از نگرانی کاربران هنگام خرید اینترنتی شارژر فست‌شارژ، کابل تایپ‌سی، پاوربانک یا هندزفری بلوتوثی مربوط به تشخیص کالای اصلی از نسخه‌های تقلبی و تطابق توان خروجی با گوشی است. در فروشگاه تکنو خان پیش از قرارگیری هر محصول در ویترین، مشخصات فنی واقعی شامل توان خروجی، پروتکل شارژ سریع (PD، PPS، QC)، نوع کانکتور و سازگاری با گوشی‌های سامسونگ، آیفون و شیائومی به‌صورت دقیق ثبت می‌شود.
        </p>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          تمامی سفارش‌ها با بسته‌بندی ایمن و ضربه‌گیر به سراسر ایران ارسال شده و شامل ۷ روز فرصت بررسی سلامت فیزیکی و اصالت کالا هستند. همچنین موجودی و قیمت محصولات به‌صورت روزانه با انبار مرکزی همگام‌سازی می‌شود تا هنگام ثبت سفارش با قیمت دقیق و کالای آماده ارسال روبه‌رو شوید. اگر پاسخ پرسش خود را در لیست بالا نیافتید، کارشناسان پشتیبانی تکنو خان از طریق صفحه تماس با ما و گفتگوی آنلاین آماده راهنمایی دقیق بر اساس مدل گوشی و بودجه شما هستند.
        </p>
      </section>
    </div>
  );
}
