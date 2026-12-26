import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Clock3 } from 'lucide-react';
import { toPersianDigits, type Article } from '@technokhan/shared';
import { formatJalali } from '@/lib/jalali';
import { ARTICLE_MEDIA } from '@/content/media-assets';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Editorial magazine card with smooth cover zoom, gradient veil, reading time and hover CTA. */
export function ArticleCard({ article, priority = false, featured = false, className }: { article: Article; priority?: boolean; featured?: boolean; className?: string }) {
  const media = ARTICLE_MEDIA[article.slug as keyof typeof ARTICLE_MEDIA];
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border/80 bg-card transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-secondary/55 hover:shadow-luxury',
        featured && 'border-secondary/45',
        className
      )}
    >
      <Link href={`/blog/${article.slug}`} className="relative block aspect-[3/2] overflow-hidden bg-muted">
        <Image
          src={article.cover}
          alt={media?.alt ?? article.title}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#090b0c90] via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-90"
        />
        <Badge className="absolute inset-s-4 top-4 border-white/20 bg-[#090b0c]/82 text-[#c8f45a] backdrop-blur-md" variant="original">
          {article.category}
        </Badge>
        <span className="absolute inset-e-4 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10.5px] font-bold text-white backdrop-blur-md tabular-nums">
          <Clock3 className="size-3 text-[#c8f45a]" aria-hidden="true" />
          {toPersianDigits(article.readingMinutes)} دقیقه
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2.5 text-[11px] font-medium text-muted-foreground">
          {formatJalali(article.publishedAt)}
        </div>
        <h2 className="text-balance text-lg font-black leading-8 text-foreground">
          <Link href={`/blog/${article.slug}`} className="transition-colors group-hover:text-secondary">
            {article.title}
          </Link>
        </h2>
        <p className="mt-2.5 line-clamp-3 text-sm leading-7 text-muted-foreground">{article.excerpt}</p>
        <Link
          href={`/blog/${article.slug}`}
          className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-extrabold text-secondary"
        >
          مطالعه راهنمای کامل
          <ArrowLeft className="size-3.5 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
