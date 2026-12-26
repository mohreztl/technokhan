import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}

/** Shared editorial heading for storefront sections with a Volt accent bar and kinetic link pill. */
export function SectionHeader({ title, description, href, linkLabel = 'مشاهده همه' }: SectionHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-3 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
      <div className="min-w-0">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-1.5 h-6 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-secondary to-[#c8f45a] shadow-[0_0_12px_rgba(200,244,90,0.45)] sm:h-7"
          />
          <h2 className="text-balance text-2xl font-black tracking-tight text-foreground sm:text-3xl">{title}</h2>
        </div>
        {description && <p className="mt-2 max-w-2xl ps-4 text-sm leading-7 text-muted-foreground">{description}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="group inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start rounded-full border border-border/80 bg-card px-4 text-xs font-bold text-foreground transition-all duration-200 hover:border-secondary/60 hover:bg-secondary/10 hover:text-secondary sm:min-h-11 sm:gap-2 sm:self-auto sm:text-sm"
        >
          {linkLabel}
          <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
