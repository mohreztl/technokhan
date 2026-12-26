import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Flame, RotateCcw, ShieldCheck, Truck, Zap } from 'lucide-react';
import { HERO_MEDIA } from '@/content/media-assets';
import { Button } from '@/components/ui/button';

const media = HERO_MEDIA[1]!;

const QUICK_CATEGORIES = [
  { label: 'شارژر فست‌شارژ', href: '/category/cables-chargers' },
  { label: 'کابل تایپ‌سی', href: '/category/phone-cables' },
  { label: 'ایرپاد و هدفون', href: '/category/headphones' },
  { label: 'پاوربانک', href: '/category/powerbank' },
  { label: 'هولدر خودرو', href: '/category/holders' },
  { label: 'فلش و رم', href: '/category/flash-memory' },
] as const;

/** High-converting mobile landing hero with instant in-stock CTA, 1-tap category pills, and industrial volt polish. */
export function HeroMobile() {
  return (
    <section
      aria-label="معرفی تکنو خان"
      className="relative isolate flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden bg-[#090b0c] px-4 pb-28 pt-6 text-[#f3f5ee] sm:px-8 sm:pt-12"
    >
      <Image
        src={media.src}
        alt="ویترین گجت‌ها و لوازم جانبی موبایل اورجینال تکنو خان"
        fill
        loading="eager"
        fetchPriority="high"
        sizes="100vw"
        className="-z-30 object-cover object-[68%_center] opacity-75"
      />
      {/* Cinematic obsidian gradient + signature volt radial ambient glow + architectural grid */}
      <div
        className="pointer-events-none absolute inset-0 -z-20 bg-gradient-to-b from-[#090b0c]/75 via-[#090b0c]/55 to-[#090b0c]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(200, 244, 90, 0.16), transparent 45%), radial-gradient(circle at 15% 85%, rgba(200, 244, 90, 0.08), transparent 40%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-20"
        aria-hidden="true"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          maskImage: 'linear-gradient(to bottom, black 20%, transparent 85%)',
        }}
      />

      <div className="w-full max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#c8f45a]/30 bg-[#090b0c]/65 px-3.5 py-1.5 text-xs font-bold text-[#f3f5ee] backdrop-blur-md">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#c8f45a] opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-[#c8f45a]" />
          </span>
          <ShieldCheck className="size-3.5 text-[#c8f45a]" aria-hidden="true" />
          ضمانت اصالت و بررسی فنی · ارسال فوری
        </span>

        <h1 className="mx-auto mt-4 max-w-[12ch] text-balance text-[clamp(2.35rem,9.5vw,4.5rem)] font-black leading-[1.1] tracking-[-0.04em] sm:mt-5">
          گجت درست، انتخاب دقیق.
        </h1>

        <p className="mx-auto mt-3 max-w-[32rem] text-pretty text-sm leading-7 text-[#f3f5ee]/85 sm:mt-4 sm:text-base sm:leading-8">
          لوازم جانبی موبایل، شارژر فست‌شارژ، کابل و ایرپاد اورجینال با قیمت روز، مشخصات روشن و گارانتی معتبر.
        </p>

        <div className="mx-auto mt-6 flex max-w-sm flex-col gap-2.5 sm:mt-7 sm:max-w-md sm:flex-row sm:justify-center sm:gap-3">
          <Button
            asChild
            size="lg"
            className="min-h-12 w-full bg-[#c8f45a] font-black text-[#090b0c] shadow-[0_14px_34px_-10px_rgba(200,244,90,0.65)] hover:bg-[#d6fa78] sm:flex-1"
          >
            <Link href="/shop?inStock=true">
              <Flame className="size-4" aria-hidden="true" />
              کالاهای آماده ارسال
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="glass"
            className="min-h-12 w-full border-white/25 bg-white/10 font-bold text-white hover:bg-white/15 sm:flex-1"
          >
            <Link href="/shop">همه محصولات فروشگاه</Link>
          </Button>
        </div>

        {/* 1-tap category quick-entry strip for instant mobile ad navigation */}
        <nav
          aria-label="دسترسی سریع دسته‌بندی‌ها"
          className="hide-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
        >
          {QUICK_CATEGORIES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-3.5 text-xs font-bold text-[#f3f5ee] backdrop-blur-md transition-colors hover:border-[#c8f45a]/60 hover:bg-[#c8f45a]/15 hover:text-[#c8f45a]"
            >
              <Zap className="size-3 text-[#c8f45a]" aria-hidden="true" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-[#f3f5ee]/80 sm:mt-6 sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="size-4 text-[#c8f45a]" aria-hidden="true" />
            ارسال سریع با رهگیری
          </span>
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw className="size-3.5 text-[#c8f45a]" aria-hidden="true" />
            ۷ روز فرصت بازگشت
          </span>
        </div>
      </div>
    </section>
  );
}
