'use client';

import * as React from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { ImagePlus, Loader2, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAdminMutations } from '@/lib/hooks/use-admin';
import { cn } from '@/lib/utils';

export const IMAGE_UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/gif';
const MAX_FILE_SIZE = 10 * 1024 * 1024;

export interface ImageUploadButtonProps {
  /** Called with the public URL of the stored image. */
  onUploaded: (url: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

/** Pick an image from the device and upload it via the admin API. */
export function ImageUploadButton({ onUploaded, label = 'آپلود تصویر', disabled, className }: ImageUploadButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { uploadImage } = useAdminMutations();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_UPLOAD_ACCEPT.split(',').includes(file.type)) {
      toast.error('فرمت تصویر پشتیبانی نمی‌شود', { description: 'فقط JPG، PNG، WebP، AVIF یا GIF مجاز است.' });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error('حجم تصویر بیش از ۱۰ مگابایت است');
      return;
    }
    try {
      const uploaded = await uploadImage.mutateAsync(file);
      toast.success('تصویر آپلود شد', { description: uploaded.name });
      onUploaded(uploaded.url);
    } catch (e) {
      toast.error('آپلود تصویر ناموفق بود', { description: e instanceof Error ? e.message : undefined });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT}
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        disabled={disabled || uploadImage.isPending}
        className={cn('gap-2', className)}
        onClick={() => inputRef.current?.click()}
      >
        {uploadImage.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
        )}
        {uploadImage.isPending ? 'در حال آپلود…' : label}
      </Button>
    </>
  );
}

export interface ImagePreviewStripProps {
  images: string[];
  size?: number;
  className?: string;
  onRemove?: (index: number) => void;
  onSetPrimary?: (index: number) => void;
}

/** Small thumbnail row for image URL lists with optional delete & set-primary actions. */
export function ImagePreviewStrip({ images, size = 64, className, onRemove, onSetPrimary }: ImagePreviewStripProps) {
  const valid = images.map((s) => s.trim()).filter(Boolean);
  if (valid.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap gap-2.5', className)}>
      {valid.map((src, i) => (
        <div
          key={`${src}-${i}`}
          className={cn(
            'group relative overflow-hidden rounded-lg border bg-white',
            i === 0 ? 'border-secondary ring-1 ring-secondary/50' : 'border-border/60'
          )}
          style={{ width: size, height: size }}
        >
          <Image
            src={src}
            alt=""
            width={size}
            height={size}
            sizes={`${size}px`}
            unoptimized={src.startsWith('http') || src.startsWith('data:')}
            className="h-full w-full object-contain p-1"
          />
          {i === 0 && (
            <span className="absolute inset-x-0 bottom-0 bg-secondary/90 py-0.5 text-center text-[9px] font-black text-secondary-foreground">
              اصلی
            </span>
          )}
          {onSetPrimary && i > 0 && (
            <button
              type="button"
              onClick={() => onSetPrimary(i)}
              aria-label="تنظیم به عنوان تصویر اصلی"
              title="تصویر اصلی"
              className="absolute inset-s-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-black/75 text-[#c8f45a] opacity-90 hover:bg-black"
            >
              <Star className="size-3" aria-hidden="true" />
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(i)}
              aria-label="حذف تصویر"
              title="حذف تصویر"
              className="absolute inset-e-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground opacity-90 hover:bg-destructive/90"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
