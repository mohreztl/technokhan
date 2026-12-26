'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/** Hides the storefront footer on `/admin*` routes where the dedicated AdminShell owns the chrome. */
export function FooterVisibility({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  if (pathname.startsWith('/admin')) return null;
  return <>{children}</>;
}
