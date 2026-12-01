import { expect, test } from '@playwright/test';

test('search focuses the input, submits with Enter and filters the shop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'عبارت جستجو' });
  await expect(input).toBeFocused();
  await input.fill('هدفون');
  await input.press('Enter');
  await page.waitForURL('**/shop?search=*');
  await expect(page.getByText('هدفون نویزکنسلینگ AirPods Max', { exact: true }).first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('شارژر GaNPrime');
  await expect(page.getByText('جستجو: هدفون', { exact: true })).toBeVisible();
});

test.describe('live catalog search', () => {
  test.use({ serviceWorkers: 'block' });

  test('instant search shows API-only products without submitting the form', async ({ page }) => {
  await page.route('**/api/v1/products?search=*', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [{
          id: 'hairdryer-api-only',
          name: 'سشوار مسافرتی هیسکا H5265 برند HISKA',
          price: 3950000,
          discountPrice: null,
          images: [],
          brand: 'hiska',
          rating: 0,
          reviewCount: 0,
          stock: 2,
        }],
        pagination: { total: 1, page: 1, limit: 6, totalPages: 1, hasNext: false, hasPrev: false },
      }),
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  await page.getByRole('searchbox', { name: 'عبارت جستجو' }).fill('سشوار');
  await expect(page.getByText('سشوار مسافرتی هیسکا H5265 برند HISKA', { exact: true })).toBeVisible();
  await expect(page.getByText('۱ نتیجه برای «سشوار»', { exact: true })).toBeVisible();
  });
});

test('recent searches, empty-state suggestions and controlled Escape work together', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'عبارت جستجو' });
  await input.fill('Anker');
  await input.press('Enter');
  await page.waitForURL('**/shop?search=*');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  await expect(page.getByText('جستجوهای اخیر', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anker', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'پاک کردن همه', exact: true }).click();
  await expect(page.getByText('جستجوهای اخیر', { exact: true })).toHaveCount(0);
  await input.fill('چیزی-که-وجود-ندارد');
  await expect(page.getByText('نتیجه‌ای پیدا نشد', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Anker', exact: true }).click();
  await expect(page.getByText(/نتیجه برای «/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'جستجوی گجت' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'جستجو', exact: true })).toBeFocused();
});

test('repeated searches on /shop replace both URL and rendered products', async ({ page }) => {
  await page.goto('/shop?search=هدفون');
  await page.getByRole('button', { name: 'جستجو', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'عبارت جستجو' });
  await input.fill('کابل');
  await input.press('Enter');
  await page.waitForURL('**/shop?search=*');
  await expect(page.getByText(/کابل کنفی Baseus/).first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('AirPods Max');
  await expect(page.getByText('جستجو: کابل', { exact: true })).toBeVisible();
});

test('production service worker serves cached home and the uncached offline fallback', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'گجت درست، انتخاب دقیق.' })).toBeVisible();
    await page.goto(`/offline-e2e-${Date.now()}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'اتصال اینترنت برقرار نیست' })).toBeVisible();
    await expect(page.getByRole('button', { name: /تلاش دوباره|بارگذاری مجدد/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'فروشگاه و صفحات ذخیره‌شده' })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test('mobile search keeps 44px controls and never widens the document', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'جستجو', exact: true }).click();
    await page.getByRole('searchbox', { name: 'عبارت جستجو' }).fill('a');
    const dialog = page.getByRole('dialog', { name: 'جستجوی گجت' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('transform', 'none');
    const audit = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
      tooSmall: [...document.querySelectorAll('dialog[open] a, dialog[open] button')].filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44);
      }).map((element) => ({
        label: element.getAttribute('aria-label') ?? element.textContent,
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })),
    }));
    expect(audit.documentWidth).toBe(audit.viewportWidth);
    expect(audit.tooSmall, JSON.stringify(audit.tooSmall)).toHaveLength(0);
    await page.keyboard.press('Escape');
  }
});


test('desktop hero keeps previous/next controls and CTA in sync', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const hero = page.locator('section[aria-roledescription="carousel"]');
  await expect(hero).toBeVisible();
  await hero.getByRole('button', { name: 'توقف حرکت خودکار اسلایدر', exact: true }).click();
  await hero.getByRole('button', { name: 'دسته بعدی', exact: true }).click();
  await expect(hero.getByRole('button', { name: 'هدفون و ایرباد', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(hero.getByRole('link', { name: 'دیدن هدفون و ایرباد', exact: true })).toHaveAttribute('href', '/category/headphones');
  await hero.getByRole('button', { name: 'دسته قبلی', exact: true }).click();
  await expect(hero.getByRole('button', { name: 'شارژرهای فوق سریع', exact: true })).toHaveAttribute('aria-pressed', 'true');
});


test('mobile catalog renders one large product per row', async ({ page }) => {
  await page.goto('/shop');
  const cards = page.locator('main article');
  const first = await cards.nth(0).boundingBox();
  const second = await cards.nth(1).boundingBox();
  expect(first).not.toBeNull();
  expect(second).not.toBeNull();
  expect(first!.width).toBeGreaterThan(340);
  expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
});

test('mobile hero is a static editorial introduction instead of a carousel', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: 'معرفی تکنو خان' });
  await expect(hero).toBeVisible();
  await expect(hero.getByRole('heading', { name: 'گجت درست، انتخاب دقیق.' })).toBeVisible();
  await expect(hero.getByRole('link', { name: 'فروشگاه را ببینید' })).toBeVisible();
  await expect(hero.getByRole('heading', { name: 'گجت درست، انتخاب دقیق.' })).toHaveCSS('text-align', 'center');
  const backgroundImage = hero.locator('img').first();
  await expect(backgroundImage).toHaveAttribute('alt', '');
  const [heroBox, imageBox] = await Promise.all([hero.boundingBox(), backgroundImage.boundingBox()]);
  expect(imageBox!.width).toBeGreaterThanOrEqual(heroBox!.width);
  expect(imageBox!.height).toBeGreaterThanOrEqual(heroBox!.height);
  await page.setViewportSize({ width: 320, height: 568 });
  const guideLink = hero.getByRole('link', { name: 'راهنمای انتخاب' });
  await expect(guideLink).toBeVisible();
  expect(await guideLink.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('a') === element;
  })).toBe(true);
  await expect(hero.getByRole('region', { name: 'اسلایدهای دسته‌بندی' })).toHaveCount(0);
  await expect(page.locator('section[aria-roledescription="carousel"]')).toHaveCount(0);
});

test.describe('deferred overlays', () => {
  test.use({ serviceWorkers: 'block' });

  test('search loads its client bundle on demand without changing keyboard behavior', async ({ page }) => {
    await page.route('**/*.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes('مثلاً شارژر ۱۰۰ وات')) await new Promise((resolve) => setTimeout(resolve, 750));
      await route.fulfill({ response, body });
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    const searchBundle = page.waitForRequest((request) => request.resourceType() === 'script');
    await page.keyboard.press('Control+k');
    await searchBundle;
    await expect(page.getByText('در حال بارگذاری جستجو…', { exact: true })).toBeVisible();
    await expect(page.getByRole('searchbox', { name: 'عبارت جستجو' })).toBeFocused();
  });

  test('support loads catalog-backed replies on demand and still answers', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'باز کردن پشتیبانی هوشمند' }).click();
    const input = page.getByRole('textbox', { name: 'پیام برای پشتیبانی' });
    await input.fill('پیشنهاد شارژر');
    const replyBundle = page.waitForResponse(async (response) => (
      response.request().resourceType() === 'script'
      && (await response.text()).includes('برای راهنمایی دقیق‌تر')
    ));
    await input.press('Enter');
    await replyBundle;
    await expect(page.getByText(/برای شروع، «شارژر/)).toBeVisible();
  });
});
