import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('shop remounts its client state when the URL query changes', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'app', 'shop', 'page.tsx'), 'utf8');
  assert.match(source, /<ShopClient\s+key=\{JSON\.stringify\(query\)\}/);
});
