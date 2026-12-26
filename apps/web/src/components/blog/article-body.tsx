import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Lightbulb, TriangleAlert } from 'lucide-react';
import type { ArticleBlock } from '@technokhan/shared';
import { toPersianDigits } from '@technokhan/shared';
import { cn } from '@/lib/utils';

/**
 * Safely renders inline internal markdown links `[label](/path)` inside article text
 * as real crawlable Next.js `<Link>` elements without ever using `dangerouslySetInnerHTML`.
 */
function InlineRichText({ text }: { text: string }) {
  if (!text.includes('](')) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  const linkRegex = /\[([^\]]+)\]\((\/[^\s)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const label = match[1]!;
    const href = match[2]!;
    parts.push(
      <Link
        key={`lnk-${idx++}`}
        href={href}
        className="font-semibold text-secondary underline decoration-secondary/45 underline-offset-4 transition-colors hover:decoration-secondary"
      >
        {label}
      </Link>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return <>{parts}</>;
}

/**
 * Renders the structured article body as a zero-JS Server Component:
 * supports H2/H3 hierarchy, inline internal links, comparison tables, callouts, quotes, images, and steps.
 */
export function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((block, i) => (
        <Block key={i} block={block} />
      ))}
    </div>
  );
}

function Block({ block }: { block: ArticleBlock }) {
  switch (block.kind) {
    case 'heading':
      if (block.level === 3) {
        return (
          <h3
            id={block.id}
            className="scroll-mt-28 pt-2 text-lg font-extrabold text-foreground text-balance sm:text-xl"
          >
            {block.text}
          </h3>
        );
      }
      return (
        <h2
          id={block.id}
          className="scroll-mt-28 pt-4 text-xl font-black text-foreground text-balance sm:text-2xl"
        >
          {block.text}
        </h2>
      );

    case 'paragraph':
      return (
        <p className="text-[15px] leading-9 text-foreground/90 sm:text-base">
          <InlineRichText text={block.text} />
        </p>
      );

    case 'list':
      return block.ordered ? (
        <ol className="space-y-2 ps-1">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-8 text-foreground/90">
              <span
                aria-hidden="true"
                className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary/15 text-xs font-bold text-secondary tabular-nums"
              >
                {toPersianDigits(i + 1)}
              </span>
              <span>
                <InlineRichText text={item} />
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="space-y-2 ps-1">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-8 text-foreground/90">
              <span aria-hidden="true" className="mt-3.5 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />
              <span>
                <InlineRichText text={item} />
              </span>
            </li>
          ))}
        </ul>
      );

    case 'table':
      return (
        <div className="overflow-x-auto overflow-y-hidden rounded-2xl border border-border bg-card touch-pan-x overscroll-x-contain">
          <table className="w-full min-w-[440px] border-collapse text-sm">
            {block.headers.length > 0 && (
              <thead>
                <tr className="border-b border-border bg-muted/60">
                  {block.headers.map((header, i) => (
                    <th key={i} scope="col" className="px-4 py-3 text-start font-extrabold text-foreground">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className="border-t border-border/70 first:border-t-0">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={cn(
                        'px-4 py-3 leading-7',
                        cIdx === 0 ? 'font-bold text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      <InlineRichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'quote':
      return (
        <blockquote className="relative rounded-2xl border-s-4 border-secondary bg-secondary/5 px-5 py-4">
          <p className="text-base leading-8 font-semibold text-foreground text-balance">«{block.text}»</p>
          {block.attribution && (
            <footer className="mt-2 text-xs text-muted-foreground">— {block.attribution}</footer>
          )}
        </blockquote>
      );

    case 'callout': {
      const tip = block.tone === 'tip';
      const Icon = tip ? Lightbulb : TriangleAlert;
      return (
        <aside
          className={cn(
            'flex gap-3 rounded-2xl border p-4',
            tip ? 'border-secondary/40 bg-secondary/10' : 'border-warning/40 bg-warning/10'
          )}
        >
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              tip ? 'bg-secondary/20 text-secondary' : 'bg-warning/15 text-warning'
            )}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-foreground">{block.title}</p>
            <p className="mt-1 text-sm leading-7 text-foreground/85">
              <InlineRichText text={block.text} />
            </p>
          </div>
        </aside>
      );
    }

    case 'image':
      return (
        <figure className="overflow-hidden rounded-2xl border border-border">
          <div className="relative aspect-16/9">
            <Image src={block.src} alt={block.alt} fill sizes="(max-width: 768px) 100vw, 720px" className="object-cover" />
          </div>
          {block.caption && (
            <figcaption className="bg-card px-4 py-2.5 text-xs text-muted-foreground">{block.caption}</figcaption>
          )}
        </figure>
      );

    case 'steps':
      return (
        <ol className="space-y-3">
          {block.items.map((step, i) => (
            <li key={i} className="flex gap-3 rounded-2xl border border-border/60 bg-card p-4">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-black text-primary-foreground tabular-nums"
              >
                {toPersianDigits(i + 1)}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-black text-foreground">{step.title}</p>
                <p className="mt-1 text-sm leading-7 text-foreground/85">
                  <InlineRichText text={step.text} />
                </p>
              </div>
            </li>
          ))}
        </ol>
      );
  }
}
