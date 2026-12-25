import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}

/** Shared editorial heading for storefront sections with an optional collection link. */
export function SectionHeader({ title, description, href, linkLabel = 'مشاهده همه' }: SectionHeaderProps) {
  return (
    <div className="mb-7 flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between sm:gap-5">
      <div className="min-w-0">
        <h2 className="text-balance text-2xl font-black tracking-tight text-foreground sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">{description}</p>}
      </div>
      {href && <Link href={href} className="group inline-flex min-h-10 shrink-0 items-center gap-1.5 self-start text-sm font-semibold text-secondary sm:min-h-11 sm:gap-2 sm:self-auto sm:text-foreground">{linkLabel}<ArrowLeft className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" /></Link>}
    </div>
  );
}
