import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Truck } from 'lucide-react';
import { HERO_MEDIA } from '@/content/media-assets';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const media = HERO_MEDIA[1]!;

export function HeroMobile() {
  return (
    <section aria-label="معرفی تکنو خان" className="relative isolate overflow-hidden bg-[#090b0c] text-[#f3f5ee]">
      <div className="pointer-events-none absolute -end-24 top-16 -z-10 size-72 rounded-full bg-[#c8f45a]/10 blur-3xl" aria-hidden="true" />
      <div className="grid gap-7 px-4 py-8 sm:px-8 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-12 lg:px-12 lg:py-12">
        <div className="min-w-0">
          <Badge variant="original" className="border-white/20 bg-white/10 text-white">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> ضمانت اصالت و بررسی سریال
          </Badge>
          <h1 className="mt-5 max-w-[12ch] text-balance text-[clamp(2.25rem,9vw,4.75rem)] font-black leading-[1.12] tracking-[-0.045em]">
            گجت درست، انتخاب دقیق.
          </h1>
          <p className="mt-4 max-w-[32rem] text-pretty text-base leading-8 text-[#f3f5ee]/75">
            گجت‌های اورجینال را با مشخصات روشن، گارانتی معتبر و راهنمای انتخاب واقعی پیدا کنید.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" className="min-w-0 flex-1 sm:flex-none">
              <Link href="/shop">فروشگاه را ببینید <ArrowLeft className="size-4" aria-hidden="true" /></Link>
            </Button>
            <Button asChild size="lg" variant="glass" className="border-white/20 bg-white/10 text-white hover:bg-white/15">
              <Link href="/categories">راهنمای انتخاب</Link>
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#f3f5ee]/65">
            <span className="inline-flex items-center gap-2"><Truck className="size-4 text-[#c8f45a]" aria-hidden="true" />ارسال سریع با رهگیری</span>
            <span>۷ روز فرصت بازگشت</span>
          </div>
        </div>

        <div className="relative aspect-[4/3] min-w-0 overflow-hidden rounded-[1.75rem] border border-white/15 bg-[#151a1b] shadow-[0_32px_90px_-40px_rgba(200,244,90,0.28)] lg:aspect-auto lg:min-h-[560px]">
          <Image
            src={media.src}
            alt={media.alt}
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 1023px) calc(100vw - 2rem), 55vw"
            className="object-cover object-[68%_center]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090b0c]/80 via-transparent to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 rounded-2xl border border-white/15 bg-[#090b0c]/75 p-4 backdrop-blur-xl">
            <div>
              <p className="text-xs text-[#f3f5ee]/60">انتخاب سردبیر تکنو خان</p>
              <p className="mt-1 text-sm font-bold">تجهیزات برای کار، سفر و هر روز</p>
            </div>
            <span className="shrink-0 rounded-full bg-[#c8f45a] px-3 py-1 text-xs font-black text-[#111315]">ORIGINAL</span>
          </div>
        </div>
      </div>
    </section>
  );
}
