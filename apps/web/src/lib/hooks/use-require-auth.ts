'use client';

import { useCallback } from 'react';
import { useAuthStore } from '@/lib/store/auth-store';
import { useUIStore } from '@/lib/store/ui-store';

/**
 * Returns `ensureAuth(redirect?)`: true when the user is signed in, otherwise
 * opens the login sheet (navigating to `redirect` after success) and returns false.
 */
export function useRequireAuth() {
  const isAuthenticated = useAuthStore((s) => s.status === 'authenticated');
  const openLoginSheet = useUIStore((s) => s.openLoginSheet);
  return useCallback(
    (redirect?: string) => {
      if (isAuthenticated) return true;
      openLoginSheet(redirect);
      return false;
    },
    [isAuthenticated, openLoginSheet]
  );
}
