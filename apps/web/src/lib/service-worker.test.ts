import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('navigation has an explicit network-first route with private routes excluded and offline fallback', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'app', 'sw.ts'), 'utf8');
  assert.match(source, /PRIVATE_ROUTE_PREFIXES.*\/admin.*\/checkout/);
  assert.match(source, /request\.mode === 'navigate'/);
  assert.match(source, /navigationStrategy\.handle\(options\)/);
  assert.match(source, /serwist\.matchPrecache\('\/~offline'\)/);
  assert.match(source, /runtimeCaching:\s*\[privateRoutesEntry,\s*navigationEntry,\s*productImageEntry,\s*catalogApiEntry,\s*\.\.\.defaultCache\]/);
});

test('runtime caching isolates public catalog API and product media without caching payment or orders', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'app', 'sw.ts'), 'utf8');
  assert.match(source, /\/api\/v1\/products/);
  assert.match(source, /\/api\/v1\/articles/);
  assert.match(source, /\/api\/v1\/settings/);
  assert.doesNotMatch(source, /\/api\/v1\/payment/);
  assert.doesNotMatch(source, /\/api\/v1\/orders/);
});
