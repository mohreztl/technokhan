'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { FAQ, toPersianDigits } from '@technokhan/shared';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

/** Searchable Persian FAQ accordion with category labels and keyboard access. */
export function FaqClient() {
  const [query, setQuery] = React.useState('');
  const items = FAQ.filter((item) => `${item.question} ${item.answer} ${item.category}`.toLocaleLowerCase('fa').includes(query.trim().toLocaleLowerCase('fa')));
  return (
    <div className="container-custom max-w-4xl py-8 sm:py-12">
      <header className="mb-8 text-center"><Badge variant="original">پاسخ روشن، پیش از انتخاب</Badge><h1 className="mt-4 text-4xl font-black">سوالات متداول تکنو خان</h1><p className="mt-3 text-sm leading-7 text-muted-foreground">اصالت، ارسال، گارانتی، پرداخت و فناوری؛ بدون پاسخ مبهم.</p></header>
      <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} label="جستجو در سوالات" placeholder="مثلاً گارانتی یا GaN" startIcon={<Search />} />
      <h2 className="mt-6 text-lg font-black text-foreground">پرسش‌های پرتکرار درباره خرید، اصالت و ارسال</h2>
      <p className="mt-2 text-xs text-muted-foreground">{toPersianDigits(items.length)} پاسخ</p>
      <Accordion type="single" defaultValue="faq-authenticity" className="mt-4">
        {items.map((item) => <AccordionItem key={item.id} value={item.id ?? `faq-${item.question}`}><AccordionTrigger><span className="flex items-center gap-3"><Badge variant="muted" size="sm">{item.category}</Badge>{item.question}</span></AccordionTrigger><AccordionContent>{item.answer}</AccordionContent></AccordionItem>)}
      </Accordion>
      <section aria-labelledby="faq-buying-assurance" className="mt-12 rounded-3xl border border-border bg-card p-6 sm:p-8">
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
