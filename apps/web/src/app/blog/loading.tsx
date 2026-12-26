import { Skeleton } from '@/components/ui/skeleton';

/** Instant route-level skeleton for the magazine index and article pages. */
export default function BlogLoading() {
  return (
    <div className="container-custom py-8" aria-busy="true" aria-label="در حال بارگذاری مجله">
      <Skeleton className="mx-auto h-10 w-72" />
      <Skeleton className="mx-auto mt-3 h-5 w-96 max-w-full" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-80 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
