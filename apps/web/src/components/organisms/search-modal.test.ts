import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('search uses a native shop form and focuses its input on open', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'organisms', 'search-modal.tsx'), 'utf8');
  assert.match(source, /action="\/shop"/);
  assert.match(source, /method="GET"/);
  assert.match(source, /inputRef\.current\?\.focus/);
  assert.match(source, /name="search"/);
  assert.doesNotMatch(source, /window\.setTimeout\(\(\) => router\.push/);
});

test('search records successful navigation in recent searches', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'organisms', 'search-modal.tsx'), 'utf8');
  assert.match(source, /useSearchState/);
  assert.match(source, /addRecentSearch\(query\)/);
  assert.match(source, /recentSearches\.map/);
});
