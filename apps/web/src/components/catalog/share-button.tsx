'use client';

import * as React from 'react';
import { Check, Copy, MessageCircle, Send, Share2 } from 'lucide-react';
import { IconButton, type IconButtonProps } from '@/components/ui/icon-button';
import { showToast } from '@/components/ui/toaster';

export interface SharePayload {
  title: string;
  text?: string;
  /** Defaults to the current page URL. */
  url?: string;
}

/** Web Share API with a copy-link fallback (toast on both paths). */
export async function shareOrCopy(payload: SharePayload): Promise<void> {
  const url = payload.url ?? (typeof window !== 'undefined' ? window.location.href : '');
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;

  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title: payload.title, text: payload.text, url });
      showToast.shareSuccess();
      return;
    } catch (err) {
      // User dismissed the share sheet — not an error worth reporting.
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }

  try {
    if (!nav?.clipboard) throw new Error('clipboard unavailable');
    await nav.clipboard.writeText(url);
    showToast.success('لینک کپی شد', 'می‌توانید آن را برای دوستان خود بفرستید.');
  } catch {
    showToast.error('امکان اشتراک‌گذاری وجود ندارد', 'لطفاً آدرس صفحه را به‌صورت دستی کپی کنید.');
  }
}

export interface ShareButtonProps extends Omit<IconButtonProps, 'label' | 'icon' | 'onClick'> {
  payload: SharePayload;
  label?: string;
}

/** Mobile native share sheet, with a rich Telegram / WhatsApp / Copy popover on desktop. */
export function ShareButton({ payload, label = 'اشتراک‌گذاری', ...props }: ShareButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentUrl = () => payload.url ?? (typeof window !== 'undefined' ? window.location.href : '');

  const handleClick = async () => {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav && typeof nav.share === 'function') {
      await shareOrCopy(payload);
      return;
    }
    setOpen((prev) => !prev);
  };

  const copyLink = async () => {
    const url = currentUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast.success('لینک کپی شد', 'می‌توانید آن را برای دوستان خود بفرستید.');
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 900);
    } catch {
      showToast.error('امکان کپی وجود ندارد');
    }
  };

  const shareUrl = currentUrl();
  const shareText = `${payload.title} — تکنو خان`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <IconButton
        label={label}
        icon={<Share2 />}
        variant="outline"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => void handleClick()}
        {...props}
      />
      {open && (
        <div
          role="menu"
          aria-label="گزینه‌های اشتراک‌گذاری"
          className="absolute inset-e-0 top-full z-40 mt-2 w-48 rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-panel"
        >
          <a
            role="menuitem"
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold hover:bg-muted"
          >
            <Send className="size-4 text-[#229ED9]" aria-hidden="true" />
            ارسال در تلگرام
          </a>
          <a
            role="menuitem"
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-semibold hover:bg-muted"
          >
            <MessageCircle className="size-4 text-[#25D366]" aria-hidden="true" />
            ارسال در واتساپ
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => void copyLink()}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold hover:bg-muted"
          >
            {copied ? (
              <Check className="size-4 text-success" aria-hidden="true" />
            ) : (
              <Copy className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            {copied ? 'کپی شد!' : 'کپی لینک محصول'}
          </button>
        </div>
      )}
    </div>
  );
}
