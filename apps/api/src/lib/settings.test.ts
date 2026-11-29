import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SITE_SETTINGS } from '@technokhan/shared';
import { prisma } from './prisma';
import { getSettings, invalidateSettingsCache } from './settings';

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
