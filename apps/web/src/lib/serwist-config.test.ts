import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('Serwist scans from the web root instead of nesting .next twice', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'serwist.config.mjs'), 'utf8');
  assert.match(source, /globDirectory:\s*'\.',/);
  assert.doesNotMatch(source, /globDirectory:\s*nextConfig\.distDir/);
});

test('Serwist limits precache to the offline shell and essential media', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'serwist.config.mjs'), 'utf8');
  assert.match(source, /precachePrerendered:\s*false/);
  assert.match(source, /\.next\/server\/app\/\{index,~offline\}\.html/);
  assert.match(source, /public\/images\/\{hero,hero-shelf\}\/\*\*\/\*\.webp/);
  assert.doesNotMatch(source, /['"]public\/\*\*\/\*['"]/);
});
