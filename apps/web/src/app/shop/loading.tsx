import { Skeleton } from '@/components/ui/skeleton';

/** Instant route-level loading skeleton for catalog listing pages. */
export default function ShopLoading() {
  return (
    <div className="container-custom py-8" aria-busy="true" aria-label="در حال بارگذاری فروشگاه">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="mt-4 h-10 w-72" />
      <div className="mt-6 flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[270px_1fr]">
        <Skeleton className="hidden h-[520px] rounded-2xl lg:block" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[370px] rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
