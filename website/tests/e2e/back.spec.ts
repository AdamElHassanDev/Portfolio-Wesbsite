// "Back" can show a page as it was left, out of the memory of the browser, without loading it again. Playwright switches
// that off, so these tests have a browser of their own.
import type { Page } from '@playwright/test';
import { HOOKS } from './contract.ts';
import { expect, test } from './fixtures.ts';

const OFF = '--disable-back-forward-cache';

test.use({
  launchOptions: async ({ launchOptions }, use) => {
    const { ignoreDefaultArgs: ignored } = launchOptions;
    await use({ ...launchOptions, ignoreDefaultArgs: Array.isArray(ignored) ? [...ignored, OFF] : [OFF] });
  },
});

/** Goes back to a page and makes sure that it comes out of the memory. */
async function goBack(page: Page, path: string) {
  // It is not loaded, so there is nothing to wait for but the address.
  await page.evaluate(() => history.back());
  await page.waitForURL(path, { waitUntil: 'commit' });
  expect(await page.evaluate(() => 'wasHere' in window), 'the page comes out of the memory').toBe(true);
}

test('a theme chosen on the next page is also there after "Back"', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/solar/');
  await page.evaluate(() => Object.assign(window, { wasHere: true }));
  for (const [theme, attribute] of [
    ['dark', 'dark'],
    ['system', null],
  ] as const) {
    await page.goto('/privacy/');
    await page.locator(`${HOOKS.themes} summary`).click();
    await page.locator(`[data-choice="${theme}"]`).click();
    await goBack(page, '/solar/');
    await expect.poll(() => page.locator('html').getAttribute('data-theme')).toBe(attribute);
    await expect(page.locator(`[data-choice="${theme}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
});
