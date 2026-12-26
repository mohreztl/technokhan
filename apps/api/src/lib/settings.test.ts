import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SITE_SETTINGS } from '@technokhan/shared';
import { prisma } from './prisma';
import { getSettings, invalidateSettingsCache, sanitizeTrustBadgeHtml } from './settings';

test('public settings fall back to bundled contact details when the database is unavailable', async () => {
  const original = prisma.siteSettings.findUnique;
  invalidateSettingsCache();
  prisma.siteSettings.findUnique = (async () => { throw new Error('database offline'); }) as typeof original;
  try {
    const settings = await getSettings();
    assert.deepEqual(settings, DEFAULT_SITE_SETTINGS);
  } finally {
    prisma.siteSettings.findUnique = original;
    invalidateSettingsCache();
  }
});

test('sanitizeTrustBadgeHtml keeps genuine enamad markup and strips XSS payloads', () => {
  const validEnamad =
    '<a referrerpolicy="origin" target="_blank" href="https://trustseal.enamad.ir/?id=12345&Code=ABC"><img referrerpolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=12345&Code=ABC" alt="اینماد" style="cursor:pointer" code="ABC"></a>';
  const cleaned = sanitizeTrustBadgeHtml(validEnamad);
  assert.match(cleaned, /^<a /);
  assert.match(cleaned, /https:\/\/trustseal\.enamad\.ir\/\?id=12345&amp;Code=ABC/);
  assert.match(cleaned, /<img /);
  assert.doesNotMatch(cleaned, /<script/i);

  assert.equal(sanitizeTrustBadgeHtml('<script>alert(1)</script>'), '');
  assert.equal(
    sanitizeTrustBadgeHtml('<img src="https://evil.example/x.png" onerror="alert(1)">'),
    ''
  );
  assert.equal(
    sanitizeTrustBadgeHtml('<a href="javascript:alert(1)"><img src="https://trustseal.enamad.ir/logo.aspx"></a>').includes('javascript:'),
    false
  );
});
