'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Phone, RefreshCw, Store, WifiOff } from 'lucide-react';
import { CONTACT } from '@technokhan/shared';
import { Button } from '@/components/ui/button';

export function OfflineClient() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : false
  );

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <div className="container-custom flex min-h-[calc(100dvh-5rem)] flex-col items-center justify-center py-12 text-center">
      <div className="relative mb-8 flex h-28 w-28 items-center justify-center rounded-full border border-secondary/30 bg-secondary/15 text-secondary">
        <WifiOff className="h-12 w-12" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-black sm:text-4xl">اتصال اینترنت برقرار نیست</h1>
      <p className="mt-3 max-w-md text-balance leading-8 text-muted-foreground">
        این صفحه در حافظهٔ دستگاه شما ذخیره نشده بود. اتصال خود را بررسی کنید و دوباره تلاش کنید؛ صفحاتی که قبلاً دیده‌اید همچنان در دسترس‌اند.
      </p>
      <p className="mt-3 text-sm font-semibold text-success" role="status" aria-live="polite">
        {online ? 'اتصال برقرار شد؛ اکنون می‌توانید دوباره تلاش کنید.' : 'حالت آفلاین فعال است.'}
      </p>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
        <Button size="lg" onClick={() => window.location.reload()} className="w-full">
          <RefreshCw className="me-2 h-4 w-4" aria-hidden="true" />
          {online ? 'بارگذاری مجدد' : 'تلاش دوباره'}
        </Button>
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/shop"><Store className="me-2 h-4 w-4" aria-hidden="true" />فروشگاه و صفحات ذخیره‌شده</Link>
        </Button>
        <Button asChild variant="ghost" size="lg" className="w-full">
          <Link href="/">صفحهٔ اصلی</Link>
        </Button>
      </div>
      {CONTACT.phoneEn ? (
        <a
          href={`tel:${CONTACT.phoneEn}`}
          className="mt-8 inline-flex min-h-[44px] items-center gap-2 text-sm text-muted-foreground hover:text-secondary"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          تماس با تکنو خان: <span dir="ltr">{CONTACT.phone}</span>
        </a>
      ) : (
        <Link
          href="/contact"
          className="mt-8 inline-flex min-h-[44px] items-center gap-2 text-sm text-muted-foreground hover:text-secondary"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          تماس با پشتیبانی تکنو خان
        </Link>
      )}
    </div>
  );
}
