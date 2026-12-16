import { test, expect, type Page } from '@playwright/test';

const major = process.env.SB_EXAMPLE ?? '10';

/** SB 8 and 9 examples ship 2 themes (toggle); SB 10 and 11 ship 3 (dropdown). */
const isDropdown = Number(major) >= 10;

const readPreviewAttribute = (page: Page) =>
  page.evaluate(() => {
    const iframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
    return iframe?.contentDocument?.documentElement.getAttribute('data-theme') ?? null;
  });

const readSavedThemeKeys = (page: Page) =>
  page.evaluate(() => {
    const key = (window as unknown as { __SB_THEME_SWITCHER_OPTIONS__?: { storageKey?: string } })
      .__SB_THEME_SWITCHER_OPTIONS__?.storageKey || 'sb-theme-switcher';
    return [localStorage.getItem(key), localStorage.getItem(`${key}-class`)];
  });

const switchTheme = async (page: Page) => {
  if (isDropdown) {
    await page.getByRole('button', { name: 'Select theme' }).click();
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
  } else {
    await page.getByRole('button', { name: /^Switch to / }).click();
  }
};

test.describe(`Storybook ${major}`, () => {
  test('switches the theme across manager and preview', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/?path=/story/example-button--primary');
    await expect(page.locator('#storybook-preview-iframe')).toBeAttached();

    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(before).toBeTruthy();
    expect(await page.evaluate(() => document.documentElement.style.colorScheme)).toBe('light');
    expect(await readSavedThemeKeys(page)).toEqual([null, null]);
    const bodyBackgroundBefore = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await switchTheme(page);

    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .not.toBe(before);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.style.colorScheme))
      .toBe('dark');
    await expect.poll(() => readPreviewAttribute(page)).toBe(
      await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
    );
    await expect
      .poll(() =>
        page.evaluate(() => {
          const iframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
          return iframe?.contentDocument?.documentElement.style.colorScheme ?? null;
        })
      )
      .toBe('dark');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .not.toBe(bodyBackgroundBefore);

    expect(errors).toEqual([]);
  });

  test('persists the theme across a reload', async ({ page }) => {
    await page.goto('/?path=/story/example-button--primary');
    await expect(page.locator('#storybook-preview-iframe')).toBeAttached();

    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));

    await switchTheme(page);

    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .not.toBe(before);
    const chosen = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe(chosen);
  });

  test('restores the chosen theme when the preview is opened directly', async ({ page }) => {
    await page.goto('/?path=/story/example-button--primary');
    await expect(page.locator('#storybook-preview-iframe')).toBeAttached();

    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));

    await switchTheme(page);

    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .not.toBe(before);
    const chosen = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));

    await page.goto('/iframe.html?id=example-button--primary&viewMode=story');
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe(chosen);
  });

  test('re-themes docs pages without crashing', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/?path=/docs/example-button--docs');

    const wrapperBackground = () =>
      page.evaluate(() => {
        const iframe = document.getElementById('storybook-preview-iframe') as HTMLIFrameElement | null;
        const doc = iframe?.contentDocument;
        const wrapper = doc?.querySelector('.sbdocs-wrapper');
        return wrapper && doc ? doc.defaultView!.getComputedStyle(wrapper).backgroundColor : null;
      });

    await expect.poll(wrapperBackground).toBeTruthy();
    const before = await wrapperBackground();

    await switchTheme(page);

    await expect.poll(wrapperBackground).not.toBe(before);
    expect(errors).toEqual([]);
  });

  test('follows live OS prefers-color-scheme changes until the user picks manually', async ({ page }) => {
    await page.route('**/*', async route => {
      const url = route.request().url();
      const isHtmlDoc =
        route.request().resourceType() === 'document' &&
        (url.endsWith('/') || url.includes('/?') || url.includes('/iframe.html'));
      if (!isHtmlDoc) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = (await response.text()).replace(/"defaultTheme":"light",?/g, '');
      await route.fulfill({ response, body });
    });

    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/?path=/story/example-button--primary');
    await expect(page.locator('#storybook-preview-iframe')).toBeAttached();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('light-theme');
    await expect.poll(() => readPreviewAttribute(page)).toBe('light-theme');
    expect(await readSavedThemeKeys(page)).toEqual([null, null]);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark-theme');
    await expect.poll(() => readPreviewAttribute(page)).toBe('dark-theme');
    expect(await readSavedThemeKeys(page)).toEqual([null, null]);

    await page.emulateMedia({ colorScheme: 'light' });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('light-theme');
    await expect.poll(() => readPreviewAttribute(page)).toBe('light-theme');

    // Manual selection locks the theme against further OS changes.
    await switchTheme(page);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
      .toBe('dark-theme');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark-theme');
    expect(await readPreviewAttribute(page)).toBe('dark-theme');
  });

  test('places the toolbar button in TOOLEXTRA when placement is right', async ({ page }) => {
    await page.route('**/*', async route => {
      const url = route.request().url();
      const isManagerDoc =
        route.request().resourceType() === 'document' &&
        (url.endsWith('/') || url.includes('/?')) &&
        !url.includes('/iframe.html');
      if (!isManagerDoc) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /"defaultTheme":"light"/g,
        '"defaultTheme":"light","placement":"right"'
      );
      await route.fulfill({ response, body });
    });

    await page.goto('/?path=/story/example-button--primary');
    const button = isDropdown
      ? page.getByRole('button', { name: 'Select theme' })
      : page.getByRole('button', { name: /^Switch to / });
    await expect(button).toBeVisible();
    const box = await button.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.x).toBeGreaterThan(viewport.width * 0.65);
  });
});
