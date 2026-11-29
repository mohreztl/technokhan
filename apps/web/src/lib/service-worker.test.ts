import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('navigation has an explicit network-first route with a precached offline fallback', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'app', 'sw.ts'), 'utf8');
  assert.match(source, /request\.mode === 'navigate'/);
  assert.match(source, /navigationStrategy\.handle\(options\)/);
  assert.match(source, /serwist\.matchPrecache\('\/~offline'\)/);
  assert.match(source, /runtimeCaching:\s*\[navigationEntry, \.\.\.defaultCache\]/);
});
