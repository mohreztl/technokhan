'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, MessageSquareText } from 'lucide-react';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { OtpForm } from '@/components/auth/otp-form';
import { PasswordForm } from '@/components/auth/password-form';
import { useUIStore } from '@/lib/store/ui-store';
import { cn } from '@/lib/utils';

export { useRequireAuth } from '@/lib/hooks/use-require-auth';

/**
 * Inline login (bottom sheet on mobile, dialog on desktop) with both OTP
 * and username/password tabs so checkout, reviews, and admin never leave the page.
 */
export function LoginSheet() {
  const open = useUIStore((s) => s.loginSheetOpen);
  const redirect = useUIStore((s) => s.loginRedirect);
  const close = useUIStore((s) => s.closeLoginSheet);
  const router = useRouter();
  const [method, setMethod] = React.useState<'otp' | 'password'>('otp');

  const handleSuccess = () => {
    const target = redirect;
    close();
    if (target) router.push(target);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
      title="ورود یا ثبت‌نام"
      description={
        method === 'otp'
          ? 'برای ادامه، شماره موبایل خود را وارد کنید؛ کد تأیید پیامک می‌شود.'
          : 'با نام کاربری یا شماره موبایل و رمز عبور وارد شوید.'
      }
      snapPoints={[0.75, 0.92]}
      desktopClassName="max-w-md"
    >
      <div className="space-y-4 pt-2">
        <div
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/70 p-1"
          role="tablist"
          aria-label="روش ورود"
        >
          <button
            type="button"
            role="tab"
            aria-selected={method === 'otp'}
            onClick={() => setMethod('otp')}
            className={cn(
              'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors',
              method === 'otp'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <MessageSquareText className="size-3.5" aria-hidden="true" />
            ورود با پیامک
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === 'password'}
            onClick={() => setMethod('password')}
            className={cn(
              'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors',
              method === 'password'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <KeyRound className="size-3.5" aria-hidden="true" />
            نام کاربری و رمز
          </button>
        </div>

        {method === 'otp' ? (
          <OtpForm compact onSuccess={handleSuccess} />
        ) : (
          <PasswordForm onSuccess={handleSuccess} />
        )}
      </div>
    </ResponsiveDialog>
  );
}
