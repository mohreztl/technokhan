import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { resolveSeoRedirect } from '@/lib/data/repository';

interface LegacyCatchAllProps {
  params: Promise<{ legacy: string[] }>;
}

/**
 * Zero-overhead catch-all for unmatched URLs: checks the persistent `SeoRedirect`
 * table and legacy WordPress root post slugs (`/<post-slug>` → `/blog/<post-slug>`)
 * before returning 404.
 */
export default async function LegacyRedirectPage({ params }: LegacyCatchAllProps) {
  const { legacy } = await params;
  const path = `/${legacy.map((seg) => decodeURIComponent(seg)).join('/')}`;

  const hit = await resolveSeoRedirect(path);
  if (hit?.targetPath) {
    if (hit.statusCode === 302) redirect(hit.targetPath);
    permanentRedirect(hit.targetPath);
  }

  notFound();
}
