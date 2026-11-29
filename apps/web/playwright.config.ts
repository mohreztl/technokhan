import { defineConfig } from '@playwright/test';

const browserName = (process.env.PLAYWRIGHT_BROWSER ?? 'chromium') as 'chromium' | 'webkit' | 'firefox';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? (browserName === 'chromium' ? 'chrome' : undefined);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3002',
    browserName,
    ...(channel ? { channel } : {}),
    headless: true,
    viewport: { width: 390, height: 844 },
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
  },
});
