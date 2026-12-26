import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Check, PackageSearch, ShieldCheck, WandSparkles } from 'lucide-react';
import { HERO_MEDIA } from '@/content/media-assets';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SectionHeader } from '@/components/storefront/section-header';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'درباره تکنو خان؛ تخصص و تضمین اصالت',
  description:
    'آشنایی با فروشگاه اینترنتی تکنو خان؛ مرجع تخصصی خرید لوازم جانبی موبایل و گجت‌های هوشمند با مشخصات شفاف، قیمت روز و ضمانت سلامت.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'درباره تکنو خان؛ تخصص و تضمین اصالت',
    description:
      'مرجع تخصصی خرید لوازم جانبی موبایل و گجت‌های هوشمند با مشخصات شفاف، قیمت روز و ضمانت سلامت.',
    url: '/about',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'درباره تکنو خان',
    description: 'خرید هوشمندانه لوازم جانبی موبایل و گجت اورجینال با تضمین اصالت.',
  },
};

/** Brand story, operating principles and direct paths to catalog and magazine. */
export default function AboutPage() {
  const principles = [
    { icon: ShieldCheck, title: 'اصالت قبل از قیمت', text: 'هر محصول با منشأ و سریال قابل بررسی عرضه می‌شود. ارزان‌ترین پیشنهاد، اگر اصالتش روشن نباشد، وارد فروشگاه نمی‌شود.' },
    { icon: PackageSearch, title: 'ویترین محدود و سنجیده', text: 'به‌جای هزاران کالای مشابه، مدل‌هایی را انتخاب می‌کنیم که از نظر کیفیت ساخت، سازگاری و پشتیبانی قابل دفاع‌اند.' },
    { icon: WandSparkles, title: 'راهنما قبل از فروش', text: 'مشخصات فنی به فارسی روشن می‌شود و راهنمای انتخاب بر اساس دستگاه و بودجه، نه فقط فروش بیشتر تصمیم می‌گیرد.' },
  ];
  return (
    <div className="container-custom py-8 sm:py-12">
      <header className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <Badge variant="original">درباره تکنو خان</Badge>
          <h1 className="mt-5 text-balance text-4xl font-black leading-tight sm:text-6xl">تکنولوژی باید انتخابش آسان باشد.</h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-muted-foreground">تکنو خان برای کسانی ساخته شده که می‌خواهند گجت خوب بخرند، نه بیشترین گجت را. ما مشخصات پیچیده را به انتخاب روشن تبدیل می‌کنیم و پشت هر محصول، اصالت و تجربه استفاده واقعی را بررسی می‌کنیم.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/shop">مشاهده فروشگاه</Link></Button><Button asChild size="lg" variant="outline"><Link href="/blog">خواندن مجله تکنو</Link></Button></div>
        </div>
        <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-border"><Image src={HERO_MEDIA[1].src} alt={HERO_MEDIA[1].alt} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" /></div>
      </header>
      <section className="mt-14"><SectionHeader title="سه اصل کاری ما" description="این اصول تصمیم می‌گیرند چه محصولی وارد تکنو خان شود و چه اطلاعاتی در اختیار شما قرار گیرد." /><div className="grid gap-5 md:grid-cols-3">{principles.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-border bg-card p-6"><Icon className="size-6 text-secondary" aria-hidden="true" /><h2 className="mt-4 text-xl font-black">{title}</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">{text}</p></article>)}</div></section>
      <section className="mt-14 rounded-3xl bg-foreground p-7 text-background sm:p-10">
        <h2 className="text-2xl font-black">تعهد ما به خرید شفاف</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">{['قیمت و تخفیف واقعی بدون بازی با درصد', 'گارانتی و شرایط بازگشت پیش از پرداخت روشن', 'عکس و مشخصات متناسب با مدل دقیق محصول', 'پاسخ صادقانه وقتی محصولی مناسب شما نیست'].map((item) => <p key={item} className="flex items-start gap-2 text-sm leading-7 text-background/80"><Check className="mt-1 size-4 shrink-0 text-[#c8f45a]" aria-hidden="true" />{item}</p>)}</div>
      </section>
      <section aria-labelledby="about-catalog-scope" className="mt-14 rounded-3xl border border-border bg-card p-7 sm:p-10">
        <h2 id="about-catalog-scope" className="text-xl font-black text-foreground sm:text-2xl">
          تنوع تخصصی در ۲۰ گروه کالایی و برندهای معتبر دیجیتال
        </h2>
        <p className="mt-4 text-sm leading-8 text-muted-foreground">
          تکنو خان مجموعه کاملی از لوازم جانبی موبایل، لپ‌تاپ و گجت‌های کاربردی شامل آداپتور و شارژر دیواری فست‌شارژ (PD و GaN)، کابل‌های شارژ تایپ‌سی و لایتنینگ، پاوربانک‌های پرظرفیت و مگ‌سیف، هندزفری بلوتوثی و ایرپاد، ساعت هوشمند، هولدر و شارژر فندکی خودرو، اسپیکر بلوتوثی، فلش مموری و کارت حافظه، مبدل OTG و هاب USB را از برندهای معتبر جهانی مانند سامسونگ، اپل، شیائومی، الدینیو، مک‌دودو، ارلدام، سلبریت، هیسکا، سن‌دیسک و فیلیپس عرضه می‌کند.
        </p>
        <p className="mt-3 text-sm leading-8 text-muted-foreground">
          تفاوت اصلی تجربه خرید در تکنو خان، اتصال مستقیم قیمت و موجودی فروشگاه به انبار واقعی و ارائه راهنماهای خرید بی‌طرفانه در مجله تخصصی تکنو است. هدف ما این است که هر کاربر پیش از پرداخت، دقیقاً بداند کدام توان شارژر، کدام ظرفیت پاوربانک یا کدام مدل هندزفری برای نیاز روزمره‌اش بهترین بازدهی و عمر باتری را دارد و سفارش خود را با بسته‌بندی مطمئن و کد رهگیری در کوتاه‌ترین زمان در سراسر ایران تحویل بگیرد.
        </p>
      </section>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'خانه', href: '/' },
          { name: 'درباره ما', href: '/about' },
        ])}
      />
    </div>
  );
}
