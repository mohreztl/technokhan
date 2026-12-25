import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { STORE_CATEGORIES, toPersianDigits, type StoreCategoryInfo } from '@technokhan/shared';
import { cn } from '@/lib/utils';

/** Six flagship categories with unique artwork for a perfectly balanced 4-column Bento Grid. */
const FEATURED_BENTO_SLUGS = [
  'cables-chargers',
  'phone-cables',
  'headphones',
  'powerbank',
  'smartwatch',
  'gaming',
] as const;

export interface BentoCategoriesProps {
  liveCategories?: StoreCategoryInfo[];
}

/** Asymmetric 6-tile image-led category grid (zero duplicate artwork) + quick-pill strip for all remaining categories. */
export function BentoCategories({ liveCategories }: BentoCategoriesProps) {
  const countBySlug = new Map<string, number>(
    (liveCategories ?? []).map((item) => [item.slug, item.productCount])
  );

  const featured = FEATURED_BENTO_SLUGS.map((slug) =>
    STORE_CATEGORIES.find((cat) => cat.slug === slug)
  ).filter((cat): cat is (typeof STORE_CATEGORIES)[number] => Boolean(cat && cat.image));

  const featuredSet = new Set<string>(FEATURED_BENTO_SLUGS);
  const secondary = STORE_CATEGORIES.filter((cat) => !featuredSet.has(cat.slug));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:auto-rows-[230px]">
        {featured.map((category, index) => {
          const count = countBySlug.get(category.slug) ?? 0;
          return (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className={cn(
                'group relative min-h-36 overflow-hidden rounded-2xl border border-border bg-card transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-secondary/50 hover:shadow-luxury sm:min-h-56',
                index === 0 && 'col-span-2 min-h-48 sm:min-h-60 lg:row-span-2 lg:min-h-0',
                index === 3 && 'col-span-2 lg:col-span-2'
              )}
            >
              <Image
                src={category.image!}
                alt={category.name}
                fill
                sizes={index === 0 ? '(max-width: 1024px) 100vw, 50vw' : '(max-width: 640px) 50vw, 25vw'}
                className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-[#090b0cf5] via-[#090b0c45] to-transparent" />
              {count > 0 && (
                <span className="absolute inset-s-3 top-3 rounded-full border border-white/15 bg-[#090b0c]/70 px-2.5 py-1 text-[11px] font-bold text-[#c8f45a] backdrop-blur-md tabular-nums sm:inset-s-4 sm:top-4">
                  {toPersianDigits(count)} کالا
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5 text-white sm:gap-3 sm:p-5">
                <span>
                  <span className="block text-sm font-black sm:text-lg">{category.name}</span>
                  <span className={cn('mt-1 line-clamp-2 text-xs leading-6 text-white/70', index === 0 ? 'block' : 'hidden sm:block')}>
                    {category.description}
                  </span>
                </span>
                <span className="mb-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-sm transition-colors group-hover:border-[#c8f45a]/60 group-hover:bg-[#c8f45a] group-hover:text-[#111315] sm:size-9">
                  <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Quick horizontal rail for the other 14 live categories */}
      <div className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto overflow-y-hidden px-4 py-1.5 touch-pan-x overscroll-x-contain sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {secondary.map((category) => {
          const count = countBySlug.get(category.slug) ?? 0;
          return (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="group inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-bold text-foreground transition-colors hover:border-secondary/60 hover:bg-secondary/5 hover:text-secondary"
            >
              <span>{category.name}</span>
              {count > 0 && (
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums group-hover:bg-secondary/15 group-hover:text-secondary">
                  {toPersianDigits(count)}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
