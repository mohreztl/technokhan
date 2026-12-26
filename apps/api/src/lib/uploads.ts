import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from './errors';

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

const MIME_BY_EXT: Record<string, string> = Object.fromEntries(
  Object.entries(EXT_BY_MIME).map(([mime, ext]) => [ext, mime])
);

export const IMAGE_MIME_TYPES = Object.keys(EXT_BY_MIME);

/** Validates that a file's leading magic bytes actually match its claimed image MIME type. */
export function matchesImageMagicBytes(buffer: Buffer, contentType: string): boolean {
  if (buffer.length < 12) return false;
  switch (contentType) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/gif': {
      const sig = buffer.subarray(0, 6).toString('ascii');
      return sig === 'GIF87a' || sig === 'GIF89a';
    }
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'image/avif': {
      if (buffer.subarray(4, 8).toString('ascii') !== 'ftyp') return false;
      const brand = buffer.subarray(8, 12).toString('ascii');
      return brand === 'avif' || brand === 'avis' || brand === 'mif1';
    }
    default:
      return false;
  }
}

/**
 * Uploads live on the api_uploads volume and are served by this API under
 * /uploads/*; the s3-sync sidecar mirrors the directory to S3 for backup.
 * Read lazily so tests can point UPLOAD_DIR at a temp directory.
 */
export function uploadDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
}

/** `2026/11/<slug>-<rand>.<ext>` — url-safe, collision-free, no Persian filenames. */
export function buildImageKey(filename: string, contentType: string, now = new Date()): string {
  const ext = EXT_BY_MIME[contentType] ?? 'bin';
  const base =
    filename
      .replace(/\.[^.]+$/, '')
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 60) || 'image';
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const rand = randomBytes(4).toString('hex');
  return `${yyyy}/${mm}/${base}-${rand}.${ext}`;
}

export interface UploadedImage {
  key: string;
  url: string;
}

export async function saveImage(input: {
  buffer: Buffer;
  filename: string;
  contentType: string;
}): Promise<UploadedImage> {
  if (!EXT_BY_MIME[input.contentType]) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'فرمت تصویر پشتیبانی نمی‌شود');
  }
  if (!matchesImageMagicBytes(input.buffer, input.contentType)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'محتوای فایل با فرمت تصویر مطابقت ندارد');
  }
  const key = buildImageKey(input.filename, input.contentType);
  const dest = path.join(uploadDir(), key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, input.buffer);
  return { key, url: `/uploads/${key}` };
}

export interface ResolvedUpload {
  absolutePath: string;
  contentType: string;
  size: number;
}

/** Resolve a request path inside the upload dir; null on traversal/symlink-escape/miss. */
export async function resolveUpload(relPath: string): Promise<ResolvedUpload | null> {
  if (!relPath || relPath.includes('\0')) return null;
  const root = path.resolve(uploadDir());
  const abs = path.resolve(root, relPath);
  if (abs !== root && !abs.startsWith(root + path.sep)) return null;
  const ext = path.extname(abs).slice(1).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) return null;
  try {
    const [realRoot, realAbs] = await Promise.all([realpath(root), realpath(abs)]);
    if (realAbs !== realRoot && !realAbs.startsWith(realRoot + path.sep)) return null;
    const info = await stat(realAbs);
    if (!info.isFile()) return null;
    return { absolutePath: realAbs, contentType, size: info.size };
  } catch {
    return null;
  }
}

export function streamUpload(absolutePath: string) {
  return createReadStream(absolutePath);
}
