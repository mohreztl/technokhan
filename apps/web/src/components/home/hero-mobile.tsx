import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Truck } from 'lucide-react';
import { HERO_MEDIA } from '@/content/media-assets';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const media = HERO_MEDIA[1]!;

export function HeroMobile() {
  return (
    <section aria-label="معرفی تکنو خان" className="relative isolate flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden bg-[#090b0c] px-4 pb-24 pt-4 text-[#f3f5ee] sm:px-8 sm:pt-12">
      <Image
        src={media.src}
        alt=""
        fill
        loading="eager"
        fetchPriority="high"
        sizes="(max-width: 1023px) 100vw, 0px"
        className="-z-20 object-cover object-[68%_center]"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#090b0c]/55 via-[#090b0c]/35 to-[#090b0c]/95" aria-hidden="true" />

      <div className="w-full max-w-3xl text-center">
        <Badge variant="original" className="border-white/25 bg-[#090b0c]/45 text-white">
          <ShieldCheck className="size-3.5" aria-hidden="true" /> ضمانت اصالت و بررسی سریال
        </Badge>
        <h1 className="mx-auto mt-4 max-w-[12ch] text-balance text-[clamp(2.25rem,9vw,4.75rem)] font-black leading-[1.12] tracking-[-0.04em] sm:mt-5">
          گجت درست، انتخاب دقیق.
        </h1>
        <p className="mx-auto mt-3 max-w-[32rem] text-pretty text-base leading-7 text-[#f3f5ee]/80 sm:mt-4 sm:leading-8">
          گجت‌های اورجینال را با مشخصات روشن، گارانتی معتبر و راهنمای انتخاب واقعی پیدا کنید.
        </p>
        <div className="mx-auto mt-5 flex max-w-sm flex-col gap-3 sm:mt-7 sm:max-w-md sm:flex-row sm:justify-center">
          <Button asChild size="lg" className="min-h-12 w-full sm:flex-1">
            <Link href="/shop">فروشگاه را ببینید <ArrowLeft className="size-4" aria-hidden="true" /></Link>
          </Button>
          <Button asChild size="lg" variant="glass" className="min-h-12 w-full border-white/25 bg-[#090b0c]/45 text-white hover:bg-[#090b0c]/65 sm:flex-1">
            <Link href="/categories">راهنمای انتخاب</Link>
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[#f3f5ee]/75 sm:mt-6">
          <span className="inline-flex items-center gap-2"><Truck className="size-4 text-[#c8f45a]" aria-hidden="true" />ارسال سریع با رهگیری</span>
          <span>۷ روز فرصت بازگشت</span>
        </div>
      </div>
    </section>
  );
}
