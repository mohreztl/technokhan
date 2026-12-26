import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { resolveSeoRedirect } from '@/lib/data/repository';
import { safeDecodeURIComponent } from '@/lib/site';

interface LegacyCatchAllProps {
  params: Promise<{ legacy: string[] }>;
}

/**
 * Zero-overhead catch-all for unmatched URLs: checks the persistent `SeoRedirect`
 * table and legacy WordPress root post slugs (`/<post-slug>` → `/blog/<post-slug>`)
 * before returning 404. Safely handles malformed percent-encoding without throwing HTTP 500.
 */
export default async function LegacyRedirectPage({ params }: LegacyCatchAllProps) {
  const { legacy } = await params;
  const decodedSegments: string[] = [];
  for (const seg of legacy) {
    const decoded = safeDecodeURIComponent(seg);
    if (decoded === null) notFound();
    decodedSegments.push(decoded);
  }
  const path = `/${decodedSegments.join('/')}`;

  const hit = await resolveSeoRedirect(path);
  if (hit?.targetPath) {
    if (hit.statusCode === 302) redirect(hit.targetPath);
    permanentRedirect(hit.targetPath);
  }

  notFound();
}
