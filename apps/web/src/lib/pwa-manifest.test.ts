import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

interface ManifestImage {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
  form_factor?: string;
}

const manifestPath = path.join(process.cwd(), 'public', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
  id: string;
  start_url: string;
  scope: string;
  display: string;
  dir: string;
  lang: string;
  icons: ManifestImage[];
  screenshots: ManifestImage[];
  share_target: { action: string; method: string; enctype?: string; params: Record<string, string> };
};

function publicFile(src: string) {
  return path.join(process.cwd(), 'public', src);
}

describe('TechnoKhan PWA manifest', () => {
  it('keeps a stable standalone RTL application identity', () => {
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/?source=pwa');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.dir, 'rtl');
    assert.equal(manifest.lang, 'fa-IR');
  });

  it('declares an explicit URL-encoded share target', () => {
    assert.equal(manifest.share_target.action, '/share');
    assert.equal(manifest.share_target.method, 'GET');
    assert.equal(manifest.share_target.enctype, 'application/x-www-form-urlencoded');
    assert.deepEqual(manifest.share_target.params, { title: 'title', text: 'text', url: 'url' });
  });

  it('provides real any and maskable icons with matching dimensions', async () => {
    for (const size of [192, 512]) {
      for (const purpose of ['any', 'maskable']) {
        const icon = manifest.icons.find((candidate) => candidate.sizes === `${size}x${size}` && candidate.purpose === purpose);
        assert.ok(icon, `Missing ${purpose} icon at ${size}`);
        assert.equal(icon.type, 'image/png');
        assert.ok(fs.existsSync(publicFile(icon.src)), `Missing ${icon.src}`);
        const metadata = await sharp(publicFile(icon.src)).metadata();
        assert.equal(metadata.width, size);
        assert.equal(metadata.height, size);
      }
    }
  });

  it('provides real narrow and wide screenshots with matching dimensions', async () => {
    for (const formFactor of ['narrow', 'wide']) {
      const screenshot = manifest.screenshots.find((candidate) => candidate.form_factor === formFactor);
      assert.ok(screenshot, `Missing ${formFactor} screenshot`);
      assert.ok(fs.existsSync(publicFile(screenshot.src)), `Missing ${screenshot.src}`);
      const [width, height] = screenshot.sizes.split('x').map(Number);
      const metadata = await sharp(publicFile(screenshot.src)).metadata();
      assert.equal(metadata.width, width);
      assert.equal(metadata.height, height);
    }
  });
});
